"""
Эндпоинты заказов в формате принятого (gs_bot) фронтенда:

  POST   /orders               — тело OrderCreate (items с product_id = variant id)
                                 → {"order_id": ...}; внутри переиспользуем
                                 create_order_from_cart (валидация, 1С, события)
  GET    /orders               — старый список (не используется новым фронтом)
  GET    /orders/history       — история для клиента (OrderHistoryItem[])
  GET    /orders/{id}          — детали в "табличном" виде {status, tab, rows}
  GET    /orders/{id}/status   — DetailedStatus для трекера доставки
  PATCH  /orders/{id}          — изменить состав/примечание (423 если уже оплачен)
  DELETE /orders/{id}          — отмена (423 если уже оплачен)
  POST   /orders/{id}/reorder  — повтор заказа в корзину (legacy, не используется)
"""
from datetime import datetime
from decimal import Decimal
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import delete, func, select
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession

from api.auth import get_current_user
from api.routers.compat import front_status
from db import get_session
from models import (
    CartItem, Category, Order, OrderEvent, OrderItem, Organization,
    Product, ProductVariant, User,
)
from services.orders import create_order_from_cart, OrderCreationError
from services.sync import make_client

router = APIRouter(prefix="/orders", tags=["orders"])

# Статусы, при которых заказ ещё можно менять/отменять (не оплачен, не на складе)
_EDITABLE_STATUSES = ("draft", "pending_1c", "invoiced")


# ─── Schemas (формат gs_bot-фронтенда) ───────────────────────────────────────

class OrderItemIn(BaseModel):
    product_id: str = ""          # = ProductVariant.id из плоского /products
    name_en: str = ""
    name_ru: str = ""
    category: str = ""
    subcategory: str = ""
    producer: str = ""
    quantity: int = 1
    unit: str = ""
    pack_size: Optional[str] = None
    price: float = 0


class OrderCreateIn(BaseModel):
    client_name: str = ""
    telegram_username: str = ""
    telegram_id: int = 0
    items: list[OrderItemIn]
    note: Optional[str] = None


class HistoryItemRow(BaseModel):
    name: str
    category: str
    subcategory: str
    producer: str
    quantity: str
    unit: str
    pack_size: str
    price: str
    note: str


class OrderHistoryItemOut(BaseModel):
    order_id: str
    datetime: str
    created_at: str
    client: str
    telegram: str
    status: str
    items: list[HistoryItemRow]


class OrderDetailOut(BaseModel):
    status: str
    tab: str
    rows: list[list[str]]


class DetailedStatusOut(BaseModel):
    order_id: str
    stage: int
    substatus: str
    paid: bool
    warehouse_accepted: bool
    in_transit: bool
    delivered: bool
    archived: bool


class OrderListItemOut(BaseModel):
    id: str
    status: str
    total_amount: float
    invoice_number: Optional[str]
    items_count: int
    created_at: datetime


class PatchOrderIn(BaseModel):
    items: Optional[list[OrderItemIn]] = None
    note: Optional[str] = None


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _dt(value: Optional[datetime]) -> str:
    return value.isoformat(sep=" ", timespec="seconds") if value else ""


async def _load_order_with_items(db: AsyncSession, order_id: str) -> Order | None:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id)
    )
    return result.scalar_one_or_none()


async def _item_categories(db: AsyncSession, items: list[OrderItem]) -> dict[str, str]:
    """variant_id → имя категории товара (для группировки на фронте)."""
    variant_ids = [i.variant_id for i in items]
    if not variant_ids:
        return {}
    rows = await db.execute(
        select(ProductVariant.id, Category.name)
        .join(Product, ProductVariant.product_id == Product.id)
        .outerjoin(Category, Product.category_id == Category.id)
        .where(ProductVariant.id.in_(variant_ids))
    )
    return {vid: (name or "") for vid, name in rows}


async def _refill_cart(db: AsyncSession, user: User, items: list[OrderItemIn]) -> int:
    """Заменяет корзину пользователя позициями из payload. Возвращает кол-во валидных."""
    await db.execute(delete(CartItem).where(CartItem.user_id == user.id))
    valid = 0
    for item in items:
        if not item.product_id or item.quantity <= 0:
            continue
        variant = await db.get(ProductVariant, item.product_id)
        if variant is None:
            continue
        db.add(CartItem(
            user_id=user.id,
            variant_id=variant.id,
            quantity=item.quantity,
        ))
        valid += 1
    await db.flush()
    return valid


# ─── Endpoints ───────────────────────────────────────────────────────────────

@router.post("")
async def create_order(
    payload: OrderCreateIn,
    user: User = Depends(get_current_user),
):
    """
    Принимает заказ в формате gs_bot-фронтенда (items с product_id = variant id),
    кладёт позиции в серверную корзину и переиспользует наш пайплайн
    create_order_from_cart (валидация остатков, счёт в 1С, события).
    """
    if not user.org_id:
        raise HTTPException(400, "Организация не привязана к аккаунту")

    onec = make_client()
    async with get_session() as db:
        org = await db.get(Organization, user.org_id)
        if not org:
            raise HTTPException(400, "Организация не найдена")

        valid = await _refill_cart(db, user, payload.items)
        if not valid:
            raise HTTPException(422, "Ни одна позиция заказа не найдена в каталоге")

        try:
            order = await create_order_from_cart(
                db, onec, user, org, payload.note or ""
            )
        except OrderCreationError as exc:
            raise HTTPException(400, str(exc))

        return {"order_id": order.id}


@router.get("", response_model=list[OrderListItemOut])
async def list_orders(user: User = Depends(get_current_user)):
    async with get_session() as db:
        result = await db.execute(
            select(Order)
            .where(Order.user_id == user.id)
            .order_by(Order.created_at.desc())
        )
        orders = result.scalars().all()

        if not orders:
            return []

        order_ids = [o.id for o in orders]
        counts_result = await db.execute(
            select(OrderItem.order_id, func.count(OrderItem.id).label("cnt"))
            .where(OrderItem.order_id.in_(order_ids))
            .group_by(OrderItem.order_id)
        )
        counts = {row.order_id: row.cnt for row in counts_result}

        return [
            OrderListItemOut(
                id=o.id,
                status=o.status,
                total_amount=float(o.total_amount),
                invoice_number=o.invoice_number,
                items_count=counts.get(o.id, 0),
                created_at=o.created_at,
            )
            for o in orders
        ]


# ВАЖНО: /history объявлен ДО /{order_id}, иначе FastAPI сматчит "history" как id
@router.get("/history", response_model=list[OrderHistoryItemOut])
async def order_history(user: User = Depends(get_current_user)):
    async with get_session() as db:
        result = await db.execute(
            select(Order)
            .options(selectinload(Order.items), selectinload(Order.organization))
            .where(Order.user_id == user.id)
            .order_by(Order.created_at.desc())
        )
        orders = result.scalars().all()

        all_items = [i for o in orders for i in o.items]
        cat_by_variant = await _item_categories(db, all_items)

        out: list[OrderHistoryItemOut] = []
        for o in orders:
            client = (o.organization.name if o.organization else "") or user.first_name
            out.append(OrderHistoryItemOut(
                order_id=o.id,
                datetime=_dt(o.created_at),
                created_at=_dt(o.created_at),
                client=client,
                telegram="",  # TODO backend field missing: TG username не храним
                status=front_status(o.status),
                items=[
                    HistoryItemRow(
                        name=i.product_name,
                        category=cat_by_variant.get(i.variant_id, ""),
                        subcategory="",
                        producer="",
                        quantity=str(i.quantity),
                        unit="",
                        pack_size=i.pack_size or "",
                        price=str(float(i.unit_price)),
                        note="",
                    )
                    for i in o.items
                ],
            ))
        return out


@router.get("/{order_id}/status", response_model=DetailedStatusOut)
async def order_status(order_id: str, user: User = Depends(get_current_user)):
    async with get_session() as db:
        order = await db.get(Order, order_id)
        if not order or order.user_id != user.id:
            raise HTTPException(404, "Заказ не найден")

        s = order.status
        paid = s in ("paid", "shipped", "delivered")
        # cancelled: stage=3 прячет кнопку отмены (трекер для отменённых неточен — TODO)
        stage = {
            "draft": 1, "pending_1c": 1,
            "invoiced": 2, "paid": 2,
            "shipped": 3, "delivered": 4,
            "cancelled": 3,
        }.get(s, 1)

        return DetailedStatusOut(
            order_id=order.id,
            stage=stage,
            substatus="paid" if paid else "",
            paid=paid,
            warehouse_accepted=s in ("paid", "shipped", "delivered"),
            in_transit=s == "shipped",
            delivered=s == "delivered",
            archived=False,
        )


@router.get("/{order_id}", response_model=OrderDetailOut)
async def get_order(order_id: str, user: User = Depends(get_current_user)):
    """
    Формат "строк листа" gs_bot-фронтенда:
    [order_id, datetime, client, telegram, name, category, subcategory,
     producer, qty, unit, pack_size, price, note, last_updated]
    """
    async with get_session() as db:
        order = await _load_order_with_items(db, order_id)
        if not order or order.user_id != user.id:
            raise HTTPException(404, "Заказ не найден")

        org = await db.get(Organization, order.org_id)
        client = (org.name if org else "") or user.first_name
        cat_by_variant = await _item_categories(db, order.items)

        rows = [
            [
                order.id,                              # 0 ORDER_ID
                _dt(order.created_at),                 # 1 DATETIME
                client,                                # 2 CLIENT
                "",                                    # 3 TELEGRAM
                i.product_name,                        # 4 NAME
                cat_by_variant.get(i.variant_id, ""),  # 5 CATEGORY
                "",                                    # 6 SUBCATEGORY
                "",                                    # 7 PRODUCER
                str(i.quantity),                       # 8 QTY
                "",                                    # 9 UNIT
                i.pack_size or "",                     # 10 PACK_SIZE
                str(float(i.unit_price)),              # 11 PRICE
                order.comment or "",                   # 12 NOTE
                _dt(order.updated_at),                 # 13 LAST_UPDATED
            ]
            for i in order.items
        ]
        return OrderDetailOut(status=front_status(order.status), tab="db", rows=rows)


@router.patch("/{order_id}")
async def patch_order(
    order_id: str,
    payload: PatchOrderIn,
    user: User = Depends(get_current_user),
):
    """Изменение состава/примечания. После оплаты/склада — 423 Locked."""
    async with get_session() as db:
        order = await _load_order_with_items(db, order_id)
        if not order or order.user_id != user.id:
            raise HTTPException(404, "Заказ не найден")
        if order.status not in _EDITABLE_STATUSES:
            raise HTTPException(423, "Заказ уже принят складом и не может быть изменён")

        if payload.note is not None:
            order.comment = payload.note

        if payload.items is not None:
            await db.execute(
                delete(OrderItem).where(OrderItem.order_id == order.id)
            )
            total = Decimal(0)
            for item in payload.items:
                variant = await db.get(ProductVariant, item.product_id)
                if variant is None:
                    continue
                product = await db.get(Product, variant.product_id)
                unit_price = variant.price or Decimal(0)
                subtotal = unit_price * item.quantity
                db.add(OrderItem(
                    order_id=order.id,
                    variant_id=variant.id,
                    product_name=product.name if product else item.name_ru,
                    pack_size=variant.pack_size,
                    sku=variant.sku,
                    quantity=item.quantity,
                    unit_price=unit_price,
                    subtotal=subtotal,
                ))
                total += subtotal
            order.total_amount = total
            # TODO: пересинхронизация изменённого заказа в 1С не реализована

        db.add(OrderEvent(
            order_id=order.id,
            event_type="updated",
            payload={"description": "Заказ изменён через Mini App"},
        ))
        await db.commit()
        return {"ok": True}


@router.delete("/{order_id}")
async def cancel_order(order_id: str, user: User = Depends(get_current_user)):
    """Отмена заказа клиентом. После оплаты/склада — 423 Locked."""
    async with get_session() as db:
        order = await db.get(Order, order_id)
        if not order or order.user_id != user.id:
            raise HTTPException(404, "Заказ не найден")
        if order.status not in _EDITABLE_STATUSES:
            raise HTTPException(423, "Заказ уже принят складом и не может быть отменён")

        order.status = "cancelled"
        db.add(OrderEvent(
            order_id=order.id,
            event_type="cancelled",
            payload={"description": "Заказ отменён клиентом через Mini App"},
        ))
        await db.commit()
        # TODO: отмена счёта в 1С не реализована
        return {"ok": True}


# ─── Reorder (legacy, новым фронтом не используется) ─────────────────────────

class SkippedItem(BaseModel):
    variant_id: str
    product_name: str
    reason: str


class ReorderOut(BaseModel):
    added: int
    skipped: list[SkippedItem]
    cart_total_items: int


@router.post("/{order_id}/reorder", response_model=ReorderOut)
async def reorder(order_id: str, user: User = Depends(get_current_user)):
    async with get_session() as db:
        order = await _load_order_with_items(db, order_id)
        if not order or order.user_id != user.id:
            raise HTTPException(404, detail={"error": "order_not_found"})

        added = 0
        skipped: list[SkippedItem] = []

        for item in order.items:
            variant = await db.get(ProductVariant, item.variant_id)

            if variant is None:
                skipped.append(SkippedItem(
                    variant_id=item.variant_id,
                    product_name=item.product_name,
                    reason="variant_not_found",
                ))
                continue

            product = await db.get(Product, variant.product_id)

            if product is None or not product.is_active:
                skipped.append(SkippedItem(
                    variant_id=item.variant_id,
                    product_name=item.product_name,
                    reason="variant_inactive",
                ))
                continue

            if not variant.is_orderable:
                skipped.append(SkippedItem(
                    variant_id=item.variant_id,
                    product_name=item.product_name,
                    reason="product_not_orderable",
                ))
                continue

            result = await db.execute(
                select(CartItem).where(
                    CartItem.user_id == user.id,
                    CartItem.variant_id == item.variant_id,
                )
            )
            existing = result.scalar_one_or_none()

            if existing:
                existing.quantity += item.quantity
            else:
                db.add(CartItem(
                    user_id=user.id,
                    variant_id=item.variant_id,
                    quantity=item.quantity,
                ))

            added += 1

        await db.commit()

        count_result = await db.execute(
            select(func.count(CartItem.id)).where(CartItem.user_id == user.id)
        )
        cart_total_items = count_result.scalar_one()

        return ReorderOut(added=added, skipped=skipped, cart_total_items=cart_total_items)
