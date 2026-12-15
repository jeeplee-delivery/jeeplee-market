export type TabKey = 'restaurants' | 'special' | 'finance' | 'account';
export type Locale = 'ar' | 'en';

export type AppRole =
  | 'super_admin'
  | 'admin'
  | 'operations_manager'
  | 'store_manager'
  | 'courier'
  | 'customer';

export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'assigned'
  | 'on_the_way'
  | 'delivered'
  | 'cancelled';

export type ServiceType =
  | 'marketplace'
  | 'special_order'
  | 'personal_delivery'
  | 'parcel'
  | 'financial';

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
  is_active?: boolean;
}

export interface Store {
  id: string;
  section_id: string;
  name: string;
  category_label: string;
  delivery_time: string;
  description: string;
  logo_url: string | null;
  cover_url?: string | null;
  whatsapp_phone: string | null;
  is_open: boolean;
  sort_order: number;
  owner_user_id?: string | null;
  opening_hours?: string | null;
  min_order_amount?: number | null;
  rating?: number | null;
}

export interface ProductVariant {
  label?: string;
  name?: string;
  price: number;
}

export interface ProductAddon {
  id: string;
  name: string;
  price: number;
  required?: boolean;
}

export interface Product {
  id: string;
  store_id: string;
  name: string;
  category_tab: string;
  description: string;
  price: number;
  discount_price?: number | null;
  variants: ProductVariant[];
  addons?: ProductAddon[];
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}

export interface CartAddon {
  id: string;
  name: string;
  price: number;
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
  addons?: CartAddon[];
  notes?: string;
}

export interface UserProfile {
  id: string;
  full_name: string;
  phone: string | null;
  email?: string | null;
  role: AppRole | string;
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
  landmark?: string | null;
  lat: number | null;
  lng: number | null;
}

export interface OrderRecord {
  id: string;
  order_ref: string;
  user_id?: string | null;
  store_id?: string | null;
  courier_id?: string | null;
  zone_id?: string | null;
  zone_name: string;
  customer_name?: string | null;
  customer_phone?: string | null;
  subtotal: number;
  delivery_fee: number;
  discount_amount?: number;
  coupon_code?: string | null;
  total: number;
  status: OrderStatus | string;
  service_type?: ServiceType | string;
  payment_method: string;
  address_text: string;
  lat?: number | null;
  lng?: number | null;
  notes: string;
  rejection_reason?: string | null;
  delivery_proof?: string | null;
  idempotency_key?: string | null;
  created_at: string;
  updated_at?: string;
}

export interface OrderItemRecord {
  id: string;
  order_id?: string;
  store_id: string | null;
  store_name: string;
  product_id: string | null;
  product_name: string;
  variant_label: string;
  unit_price: number;
  qty: number;
  line_total: number;
  addons_json?: CartAddon[] | null;
  item_notes?: string | null;
}

export interface OrderStatusHistory {
  id: string;
  order_id: string;
  status: OrderStatus | string;
  changed_by?: string | null;
  note?: string | null;
  created_at: string;
}

export interface CouponRecord {
  id: string;
  code: string;
  discount_type: 'percent' | 'fixed';
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  is_active: boolean;
  expires_at: string | null;
}

export interface FinanceRequestRecord {
  id: string;
  user_id?: string | null;
  customer_name: string;
  customer_phone?: string | null;
  service_type: string;
  amount_text: string;
  location_text?: string | null;
  notes?: string | null;
  status?: string;
  created_at: string;
}

export interface SupportTicketRecord {
  id: string;
  user_id?: string | null;
  order_ref?: string | null;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  created_at: string;
}

export interface AuditLogRecord {
  id: string;
  actor_id?: string | null;
  actor_role?: string | null;
  action: string;
  entity_type: string;
  entity_id?: string | null;
  details?: Record<string, unknown> | null;
  created_at: string;
}

export interface ToastItem {
  id: number;
  text: string;
}
