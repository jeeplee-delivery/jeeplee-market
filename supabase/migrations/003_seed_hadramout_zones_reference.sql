-- ============================================================================
-- JEEPLEE ONE PLATFORM — Migration 003: Reference Hadramout Delivery Zones
-- Guidance pricing only — review & adjust from Admin Dashboard before enabling.
-- Idempotent (ON CONFLICT DO NOTHING) to protect existing live zone fees.
-- ============================================================================

INSERT INTO public.zones (id, name, delivery_fee, sort_order, is_active)
VALUES
  ('zone_seiyun_inner', 'داخل سيئون', 1500, 1, true),
  ('zone_shuhuh', 'شحوح', 3000, 2, true),
  ('zone_ghurfah', 'الغرفة', 3500, 3, true),
  ('zone_taris', 'تريس', 3500, 4, true),
  ('zone_babakr', 'بابكر', 4000, 5, true),
  ('zone_khiyam', 'الخيام', 4000, 6, true),
  ('zone_hawtah', 'الحوطة', 5500, 7, true),
  ('zone_shibam', 'شبام', 6000, 8, true)
ON CONFLICT (id) DO NOTHING;
