"""
Совместимость с фронтендом gs_bot (Mini App teammate-версии).

Эндпоинты, которых ждёт принятый фронтенд, поверх нашей реляционной схемы:
  • GET  /products            — плоский каталог {products: [...]} (variant = позиция)
  • POST /reservations        — брони на 3 дня
  • GET  /staff/clients       — клиенты (для staff-панели)
  • GET  /staff/orders        — заказы с русскими статусами
  • GET  /staff/escalations   — заглушка [] (нет модели эскалаций — TODO)
  • POST /staff/escalations/{id}/reply — 501 (TODO backend missing)
"""
import logging
import re
from datetime import datetime
from typing import Any, Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select

from api.auth import get_current_user
from db import get_session
from models import (
    Brand, Category, Order, Organization, Product, ProductVariant,
    Reservation, User,
)

logger = logging.getLogger(__name__)

router = APIRouter(tags=["compat"])

# Роли, которым доступна staff-панель.
# У нас в БД есть только client/admin; owner/operator/manager — на будущее.
STAFF_ROLES = {"admin", "owner", "operator", "manager"}

# Наши статусы → метки фронтенда (история/трекер)
STATUS_TO_FRONT = {
    "draft":      "new",
    "pending_1c": "new",
    "invoiced":   "sent",       # счёт выставлен, ждём оплату
    "paid":       "paid",
    "shipped":    "in_transit",
    "delivered":  "delivered",
    "cancelled":  "cancelled",
}

# Наши статусы → русские метки staff-панели
STATUS_TO_STAFF_RU = {
    "draft":      "Новый",
    "pending_1c": "Новый",
    "invoiced":   "Не оплачено",
    "paid":       "Принят складом",
    "shipped":    "В пути",
    "delivered":  "Доставлен",
    "cancelled":  "Отменён",
}


def front_status(status: str) -> str:
    return STATUS_TO_FRONT.get(status, "new")


def _require_staff(user: User) -> None:
    if user.role not in STAFF_ROLES:
        raise HTTPException(403, "Доступ только для сотрудников")


def _dt(value: Optional[datetime]) -> str:
    return value.isoformat(sep=" ", timespec="seconds") if value else ""


# ─── Flat catalog: GET /products ─────────────────────────────────────────────

class FlatProduct(BaseModel):
    id: str            # = ProductVariant.id (в заказы уходит именно вариант)
    category: str      # корневая категория ("ИХЛА", "БИОХИМИЯ"...)
    name: str
    brand: str
    unit: str
    pack_size: int     # 50 / 100 / 1 — фронт мержит варианты 50/100
    price: float       # 0 = "по запросу"
    in_stock: bool
    note: str          # подкатегория — фронт группирует панели по note


class FlatProductsOut(BaseModel):
    products: list[FlatProduct]


_PACK_NUM_RE = re.compile(r"(\d+)")
_OPRED_RE = re.compile(r"\d+\s*опред", re.IGNORECASE)


def _pack_num(pack_size: str) -> int:
    m = _PACK_NUM_RE.search(pack_size or "")
    return int(m.group(1)) if m else 1


@router.get("/products", response_model=FlatProductsOut)
async def flat_products(_: User = Depends(get_current_user)):
    """
    Каталог в формате gs_bot-фронтенда: каждый вариант фасовки — отдельная
    плоская позиция. Варианты "N опред." одного товара получают одинаковый
    name — фронт мержит их в переключатель 50/100.
    """
    async with get_session() as db:
        cats = (await db.execute(select(Category))).scalars().all()
        cat_by_id = {c.id: c for c in cats}

        def root_name(cat_id: Optional[str]) -> str:
            seen = set()
            while cat_id and cat_id in cat_by_id and cat_id not in seen:
                seen.add(cat_id)
                cat = cat_by_id[cat_id]
                if not cat.parent_id:
                    return cat.name
                cat_id = cat.parent_id
            return ""

        def subcat_name(cat_id: Optional[str]) -> str:
            cat = cat_by_id.get(cat_id or "")
            return cat.name if cat and cat.parent_id else ""

        brands = (await db.execute(select(Brand))).scalars().all()
        brand_by_id = {b.id: b.name for b in brands}

        products = (
            (await db.execute(
                select(Product).where(Product.is_active == True)  # noqa: E712
            )).scalars().all()
        )
        variants = (
            (await db.execute(
                select(ProductVariant).order_by(ProductVariant.sort_order,
                                                ProductVariant.pack_size)
            )).scalars().all()
        )
        variants_by_product: dict[str, list[ProductVariant]] = {}
        for v in variants:
            variants_by_product.setdefault(v.product_id, []).append(v)

        out: list[FlatProduct] = []
        for p in products:
            p_variants = variants_by_product.get(p.id, [])
            non_opred = [v for v in p_variants if not _OPRED_RE.search(v.pack_size or "")]
            for v in p_variants:
                if _OPRED_RE.search(v.pack_size or ""):
                    # "50 опред." / "100 опред." — одинаковый name для мержа 50/100
                    name = p.name
                elif len(non_opred) > 1:
                    # несколько фасовок без "опред" — различаем по фасовке
                    name = f"{p.name} ({v.pack_size})"
                else:
                    name = p.name
                out.append(FlatProduct(
                    id=v.id,
                    category=root_name(p.category_id),
                    name=name,
                    brand=brand_by_id.get(p.brand_id or "", "") or "",
                    unit=v.unit,
                    pack_size=_pack_num(v.pack_size),
                    price=float(v.price) if v.price is not None else 0.0,
                    in_stock=v.is_orderable,  # TODO backend field missing: реального
                                              # остатка нет — считаем orderable=в наличии
                    note=subcat_name(p.category_id),
                ))
        return FlatProductsOut(products=out)


# ─── Reservations: POST /reservations ────────────────────────────────────────

class ReservationItemIn(BaseModel):
    product_id: Optional[str] = None
    name: str = ""
    brand: str = ""
    category: str = ""
    quantity: int = 1
    unit: str = ""
    pack_size: Optional[Any] = None
    price: float = 0


class ReservationIn(BaseModel):
    res_id: str
    created_at: datetime
    expires_at: datetime
    telegram_id: int
    username: str = ""
    client_name: str = ""
    note: str = ""
    items: list[ReservationItemIn] = []


@router.post("/reservations")
async def create_reservation(
    payload: ReservationIn,
    user: User = Depends(get_current_user),
):
    async with get_session() as db:
        existing = await db.get(Reservation, payload.res_id)
        if existing:
            return {"ok": True, "id": existing.id}

        db.add(Reservation(
            id=payload.res_id,
            user_id=user.id,
            client_name=payload.client_name,
            username=payload.username,
            note=payload.note,
            items=[i.model_dump() for i in payload.items],
            created_at=payload.created_at,
            expires_at=payload.expires_at,
        ))
        await db.commit()
        return {"ok": True, "id": payload.res_id}


# ─── Staff panel ─────────────────────────────────────────────────────────────

class StaffClientOut(BaseModel):
    telegram_id: int
    username: str
    full_name: str
    added_at: str
    manager_id: Optional[int] = None
    manager_username: Optional[str] = None


@router.get("/staff/clients", response_model=list[StaffClientOut])
async def staff_clients(user: User = Depends(get_current_user)):
    _require_staff(user)
    async with get_session() as db:
        result = await db.execute(
            select(User, Organization)
            .outerjoin(Organization, User.org_id == Organization.id)
            .where(User.role == "client")
            .order_by(User.created_at.desc())
        )
        rows = result.all()
        return [
            StaffClientOut(
                telegram_id=u.telegram_id,
                username="",  # TODO backend field missing: TG username не храним
                full_name=(f"{u.first_name} {u.last_name}".strip()
                           or (org.name if org else "")
                           or str(u.telegram_id)),
                added_at=_dt(u.created_at),
                manager_id=None,
            )
            for u, org in rows
        ]


class StaffOrderOut(BaseModel):
    id: str
    datetime: str
    client_tg_id: str
    client_username: str
    client_name: str
    items: str
    note: str
    total: str
    status: str
    updated_at: str


@router.get("/staff/orders", response_model=list[StaffOrderOut])
async def staff_orders(user: User = Depends(get_current_user)):
    _require_staff(user)
    async with get_session() as db:
        from sqlalchemy.orm import selectinload

        result = await db.execute(
            select(Order)
            .options(selectinload(Order.items),
                     selectinload(Order.user),
                     selectinload(Order.organization))
            .order_by(Order.created_at.desc())
            .limit(300)
        )
        orders = result.scalars().all()

        out: list[StaffOrderOut] = []
        for o in orders:
            items_str = ", ".join(
                f"{i.product_name} ×{i.quantity}" for i in o.items
            )
            client_name = (
                (o.organization.name if o.organization else "")
                or f"{o.user.first_name} {o.user.last_name}".strip()
            )
            total = float(o.total_amount or 0)
            out.append(StaffOrderOut(
                id=o.id,
                datetime=_dt(o.created_at),
                client_tg_id=str(o.user.telegram_id if o.user else ""),
                client_username="",  # TODO backend field missing: TG username не храним
                client_name=client_name,
                items=items_str,
                note=o.comment or "",
                total=f"{total:,.0f} сум".replace(",", " ") if total else "",
                status=STATUS_TO_STAFF_RU.get(o.status, o.status),
                updated_at=_dt(o.updated_at),
            ))
        return out


@router.get("/staff/escalations")
async def staff_escalations(user: User = Depends(get_current_user)):
    """Эскалаций (вопросов клиентов) в бэкенде нет — TODO backend missing."""
    _require_staff(user)
    return []


@router.post("/staff/escalations/{escalation_id}/reply")
async def staff_escalation_reply(
    escalation_id: str,
    user: User = Depends(get_current_user),
):
    _require_staff(user)
    raise HTTPException(501, "Эскалации не реализованы в бэкенде (TODO)")
