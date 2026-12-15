-- ============================================================================
-- JEEPLEE ONE PLATFORM — Migration 001: Non-Destructive Unified Schema Extensions
-- Safe to run on existing Supabase database (additive only; never drops tables).
-- ============================================================================

-- 1. Extend existing `stores` table cleanly
ALTER TABLE IF EXISTS public.stores
  ADD COLUMN IF NOT EXISTS owner_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS cover_url text,
  ADD COLUMN IF NOT EXISTS opening_hours text,
  ADD COLUMN IF NOT EXISTS min_order_amount numeric(12,2) DEFAULT 0 CHECK (min_order_amount >= 0),
  ADD COLUMN IF NOT EXISTS rating numeric(3,2) CHECK (rating IS NULL OR (rating >= 0 AND rating <= 5));

CREATE INDEX IF NOT EXISTS idx_stores_owner_user_id ON public.stores(owner_user_id);

-- 2. Extend existing `products` table cleanly
ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS discount_price numeric(12,2) CHECK (discount_price IS NULL OR discount_price >= 0),
  ADD COLUMN IF NOT EXISTS addons jsonb DEFAULT '[]'::jsonb;

-- 3. Extend existing `orders` table cleanly
ALTER TABLE IF EXISTS public.orders
  ADD COLUMN IF NOT EXISTS store_id text REFERENCES public.stores(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS courier_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS service_type text DEFAULT 'marketplace',
  ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) DEFAULT 0 CHECK (discount_amount >= 0),
  ADD COLUMN IF NOT EXISTS coupon_code text,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS delivery_proof text,
  ADD COLUMN IF NOT EXISTS idempotency_key text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_idempotency_key
  ON public.orders(idempotency_key) WHERE idempotency_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_orders_courier_id ON public.orders(courier_id);
CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_store_id ON public.orders(store_id);

-- 4. Extend existing `order_items` table cleanly
ALTER TABLE IF EXISTS public.order_items
  ADD COLUMN IF NOT EXISTS addons_json jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS item_notes text;

-- 5. Extend existing `finance_requests` table cleanly
ALTER TABLE IF EXISTS public.finance_requests
  ADD COLUMN IF NOT EXISTS status text DEFAULT 'pending';

-- 6. Order Status History (Audit trail for tracking timeline)
CREATE TABLE IF NOT EXISTS public.order_status_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  status text NOT NULL,
  changed_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  note text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_order_status_history_order_id ON public.order_status_history(order_id);

-- 7. Courier Profiles
CREATE TABLE IF NOT EXISTS public.courier_profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  vehicle_type text DEFAULT 'motorcycle',
  vehicle_plate text,
  is_available boolean NOT NULL DEFAULT false,
  consent_live_location boolean NOT NULL DEFAULT false,
  current_lat double precision,
  current_lng double precision,
  location_updated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 8. Flexible Delivery Pricing Rules (Zone + Distance + Special Overrides)
CREATE TABLE IF NOT EXISTS public.delivery_pricing_rules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_zone_id text REFERENCES public.zones(id) ON DELETE CASCADE,
  destination_zone_id text REFERENCES public.zones(id) ON DELETE CASCADE,
  base_fee numeric(12,2) NOT NULL CHECK (base_fee >= 0),
  extra_km_fee numeric(12,2) NOT NULL DEFAULT 0 CHECK (extra_km_fee >= 0),
  surge_multiplier numeric(5,2) NOT NULL DEFAULT 1.00 CHECK (surge_multiplier >= 1.00),
  is_active boolean NOT NULL DEFAULT true,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 9. Customer Favorites (persisted across devices)
CREATE TABLE IF NOT EXISTS public.customer_favorites (
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  store_id text NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, store_id)
);

-- 10. Coupons & Redemptions
CREATE TABLE IF NOT EXISTS public.coupons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  discount_type text NOT NULL CHECK (discount_type IN ('percent', 'fixed')),
  discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
  min_order_amount numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_order_amount >= 0),
  max_discount_amount numeric(12,2) CHECK (max_discount_amount IS NULL OR max_discount_amount > 0),
  usage_limit integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  used_count integer NOT NULL DEFAULT 0 CHECK (used_count >= 0),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.coupon_redemptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  order_id uuid REFERENCES public.orders(id) ON DELETE CASCADE,
  discount_applied numeric(12,2) NOT NULL CHECK (discount_applied >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 11. Immutable Wallet / Jeep Lee Plus+ Transactions Ledger
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  amount numeric(12,2) NOT NULL,
  balance_after numeric(12,2) NOT NULL CHECK (balance_after >= 0),
  tx_type text NOT NULL CHECK (tx_type IN ('credit', 'debit', 'refund', 'plus_renewal')),
  reference_order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_user_id ON public.wallet_transactions(user_id);

-- 12. Unified Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  notif_type text NOT NULL DEFAULT 'order',
  is_read boolean NOT NULL DEFAULT false,
  metadata jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user_id ON public.notifications(user_id);

-- 13. Support Tickets & Complaints
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  order_ref text,
  subject text NOT NULL,
  message text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 14. Admin Audit Logs
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  actor_role text,
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id text,
  details jsonb DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.audit_logs(created_at DESC);
