export interface Product {
  id: string;
  category: string;
  name: string;       // display name (replaces name_ru/name_en)
  brand: string;      // manufacturer (replaces producer)
  unit: string;
  pack_size: number;  // quantity per pack (e.g. 50, 100, 1)
  price: number;      // price in UZS; 0 = on request
  in_stock: boolean;
  note: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
  selectedPackSize: '50T' | '100T' | null; // for ИХЛА reagents with dual packs
}

export interface OrderItem {
  product_id: string;
  name_en: string;
  name_ru: string;
  category: string;
  subcategory: string;
  producer: string;
  quantity: number;
  unit: string;
  pack_size: string | null;
  price: number;
}

export interface OrderCreate {
  client_name: string;
  telegram_username: string;
  telegram_id: number;
  items: OrderItem[];
  note?: string;
}

export interface OrderHistoryItem {
  order_id: string;
  datetime: string;
  created_at?: string;
  client: string;
  telegram: string;
  status: 'new' | 'sent' | 'paid' | 'warehouse' | 'in_transit' | 'accepted' | 'delivered' | 'cancelled' | 'expired';
  items: {
    name: string;
    category: string;
    subcategory: string;
    producer: string;
    quantity: string;
    unit: string;
    pack_size: string;
    price: string;
    note: string;
  }[];
}

// API response for GET /orders/{order_id}
// rows[i] = raw sheet row: [order_id, datetime, client, telegram, name, category, subcategory, producer, qty, unit, pack_size, price, note, last_updated]
export interface OrderDetailResponse {
  status: OrderStatus;
  tab: string;
  rows: string[][];
}

export type OrderStatus = 'new' | 'sent' | 'paid' | 'warehouse' | 'in_transit' | 'accepted' | 'delivered' | 'cancelled' | 'expired';

export interface Reservation {
  id: string;
  items: CartItem[];
  createdAt: string;  // ISO 8601
  expiresAt: string;  // ISO 8601, createdAt + 3 days
  note: string;
}

export interface TelegramUser {
  id: number;
  first_name: string;
  last_name?: string;
  username?: string;
  language_code?: string;
}
