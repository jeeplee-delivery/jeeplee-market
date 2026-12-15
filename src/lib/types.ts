export type TabKey = 'restaurants' | 'special' | 'finance' | 'account';

export interface MarketSection {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

export interface Zone {
  id: string;
  name: string;
  delivery_fee: number;
  sort_order: number;
}

export interface Store {
  id: string;
  section_id: string;
  name: string;
  category_label: string;
  delivery_time: string;
  description: string;
  logo_url: string | null;
  whatsapp_phone: string | null;
  is_open: boolean;
  sort_order: number;
}

export interface ProductVariant {
  label?: string;
  name?: string;
  price: number;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  category_tab: string;
  description: string;
  price: number;
  variants: ProductVariant[];
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}

export interface CartItem {
  key: string;
  storeId: string;
  storeName: string;
  productId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  qty: number;
}

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string | null;
  role: string;
  default_zone_id: string | null;
  plus_code: string | null;
  plus_balance: number;
  plus_expires_at: string | null;
}

export interface SavedAddress {
  id: string;
  label: string;
  zone_id: string | null;
  address_text: string;
  lat: number | null;
  lng: number | null;
}

export interface OrderRecord {
  id: string;
  order_ref: string;
  zone_name: string;
  subtotal: number;
  delivery_fee: number;
  total: number;
  status: string;
  payment_method: string;
  address_text: string;
  notes: string;
  created_at: string;
}

export interface OrderItemRecord {
  id: string;
  store_id: string | null;
  store_name: string;
  product_id: string | null;
  product_name: string;
  variant_label: string;
  unit_price: number;
  qty: number;
  line_total: number;
}

export interface ToastItem {
  id: number;
  text: string;
}
