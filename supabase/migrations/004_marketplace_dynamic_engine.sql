-- ============================================================================
-- JEEPLEE MARKET — Migration 004: Dynamic Multi-Vertical Marketplace Engine
-- Additive only: preserves all existing tables and columns safely.
-- ============================================================================

-- 1. Dynamic Sections (supports sub-categories, vertical templates & attribute schemas)
ALTER TABLE IF EXISTS public.market_sections
  ADD COLUMN IF NOT EXISTS slug text,
  ADD COLUMN IF NOT EXISTS parent_id text REFERENCES public.market_sections(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS vertical_type text DEFAULT 'food',
  ADD COLUMN IF NOT EXISTS image_url text,
  ADD COLUMN IF NOT EXISTS attribute_schema jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_active boolean DEFAULT true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_market_sections_slug
  ON public.market_sections(slug) WHERE slug IS NOT NULL;

-- 2. Multi-Vendor Store Extensions (branches, service zones, vertical type)
ALTER TABLE IF EXISTS public.stores
  ADD COLUMN IF NOT EXISTS vertical_type text DEFAULT 'food',
  ADD COLUMN IF NOT EXISTS branches_json jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS service_zones jsonb DEFAULT '[]'::jsonb;

-- 3. Dynamic Product Attributes, Multi-Image Gallery, Brand & Inventory Stock
ALTER TABLE IF EXISTS public.products
  ADD COLUMN IF NOT EXISTS brand text,
  ADD COLUMN IF NOT EXISTS stock_qty integer CHECK (stock_qty IS NULL OR stock_qty >= 0),
  ADD COLUMN IF NOT EXISTS gallery_urls jsonb DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS attributes_json jsonb DEFAULT '{}'::jsonb;

-- 4. Dedicated Service Requests Table (separated from product orders for clean accounting)
CREATE TABLE IF NOT EXISTS public.service_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_ref text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  service_category text NOT NULL CHECK (
    service_category IN (
      'special_order',
      'parcel',
      'document_delivery',
      'personal_ride',
      'home_maintenance',
      'business_courier',
      'appointment_booking'
    )
  ),
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  pickup_address text,
  dropoff_address text,
  zone_id text REFERENCES public.zones(id) ON DELETE SET NULL,
  details text NOT NULL,
  attachment_url text,
  estimated_fee numeric(12,2) CHECK (estimated_fee IS NULL OR estimated_fee >= 0),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'quoted', 'confirmed', 'assigned', 'in_progress', 'completed', 'cancelled')
  ),
  assigned_courier_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_service_requests_user_id ON public.service_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_service_requests_status ON public.service_requests(status);

ALTER TABLE IF EXISTS public.service_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "service_requests_select_own_or_ops" ON public.service_requests;
CREATE POLICY "service_requests_select_own_or_ops" ON public.service_requests
  FOR SELECT USING (
    user_id = auth.uid()
    OR assigned_courier_id = auth.uid()
    OR public.is_ops_or_admin()
  );

DROP POLICY IF EXISTS "service_requests_insert_any_auth" ON public.service_requests;
CREATE POLICY "service_requests_insert_any_auth" ON public.service_requests
  FOR INSERT WITH CHECK (true);

DROP POLICY IF EXISTS "service_requests_update_ops_or_courier" ON public.service_requests;
CREATE POLICY "service_requests_update_ops_or_courier" ON public.service_requests
  FOR UPDATE USING (
    assigned_courier_id = auth.uid()
    OR public.is_ops_or_admin()
  );
