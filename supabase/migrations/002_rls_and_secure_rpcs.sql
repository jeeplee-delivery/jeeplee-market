-- ============================================================================
-- JEEPLEE ONE PLATFORM — Migration 002: RBAC Row Level Security & Secure RPCs
-- Enforces server-side permissions, price integrity, and immutable Plus+ ledger.
-- ============================================================================

-- Helper: returns normalized role of current authenticated user
CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT lower(trim(role)) FROM public.profiles WHERE id = auth.uid()),
    'customer'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_ops_or_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT public.current_user_role() IN ('super_admin', 'admin', 'operations_manager');
$$;

-- Enable RLS on all sensitive tables
ALTER TABLE IF EXISTS public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.order_status_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.wallet_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.support_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS public.courier_profiles ENABLE ROW LEVEL SECURITY;

-- Profiles: users can view their own profile; cannot self-edit role or plus_balance!
DROP POLICY IF EXISTS "profiles_select_own_or_admin" ON public.profiles;
CREATE POLICY "profiles_select_own_or_admin" ON public.profiles
  FOR SELECT USING (id = auth.uid() OR public.is_ops_or_admin());

DROP POLICY IF EXISTS "profiles_update_safe_fields" ON public.profiles;
CREATE POLICY "profiles_update_safe_fields" ON public.profiles
  FOR UPDATE USING (id = auth.uid() OR public.is_ops_or_admin())
  WITH CHECK (
    public.is_ops_or_admin()
    OR (
      id = auth.uid()
      AND role IS NOT DISTINCT FROM (SELECT p.role FROM public.profiles p WHERE p.id = auth.uid())
      AND plus_balance IS NOT DISTINCT FROM (SELECT p.plus_balance FROM public.profiles p WHERE p.id = auth.uid())
    )
  );

-- Wallet transactions: read own or admin; direct browser inserts forbidden (RPC only)
DROP POLICY IF EXISTS "wallet_tx_select_own_or_admin" ON public.wallet_transactions;
CREATE POLICY "wallet_tx_select_own_or_admin" ON public.wallet_transactions
  FOR SELECT USING (user_id = auth.uid() OR public.is_ops_or_admin());

-- Notifications: read/update own
DROP POLICY IF EXISTS "notifications_own" ON public.notifications;
CREATE POLICY "notifications_own" ON public.notifications
  FOR ALL USING (user_id = auth.uid() OR public.is_ops_or_admin());

-- Support tickets: create own, view own or admin
DROP POLICY IF EXISTS "tickets_select_own_or_admin" ON public.support_tickets;
CREATE POLICY "tickets_select_own_or_admin" ON public.support_tickets
  FOR SELECT USING (user_id = auth.uid() OR public.is_ops_or_admin());

DROP POLICY IF EXISTS "tickets_insert_auth" ON public.support_tickets;
CREATE POLICY "tickets_insert_auth" ON public.support_tickets
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Audit logs: admin/ops read-only
DROP POLICY IF EXISTS "audit_logs_admin_read" ON public.audit_logs;
CREATE POLICY "audit_logs_admin_read" ON public.audit_logs
  FOR SELECT USING (public.is_ops_or_admin());

-- Order Status History: readable by order owner, assigned courier, or admin
DROP POLICY IF EXISTS "order_history_select" ON public.order_status_history;
CREATE POLICY "order_history_select" ON public.order_status_history
  FOR SELECT USING (
    public.is_ops_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_status_history.order_id
        AND (o.user_id = auth.uid() OR o.courier_id = auth.uid())
    )
  );

-- Secure RPC 1: Transition Order Status with Role & Audit Verification
CREATE OR REPLACE FUNCTION public.transition_order_status_secure(
  p_order_id uuid,
  p_new_status text,
  p_note text DEFAULT NULL,
  p_courier_id uuid DEFAULT NULL
)
RETURNS public.orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_role text := public.current_user_role();
  v_order public.orders;
BEGIN
  SELECT * INTO v_order FROM public.orders WHERE id = p_order_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found';
  END IF;

  IF v_role NOT IN ('super_admin', 'admin', 'operations_manager', 'store_manager', 'courier') THEN
    RAISE EXCEPTION 'Unauthorized role: %', v_role;
  END IF;

  IF v_role = 'courier' AND p_new_status NOT IN ('assigned', 'on_the_way', 'delivered') THEN
    RAISE EXCEPTION 'Couriers can only transition to assigned, on_the_way, or delivered';
  END IF;

  IF v_role = 'store_manager' AND p_new_status NOT IN ('confirmed', 'preparing', 'cancelled') THEN
    RAISE EXCEPTION 'Store managers can only transition to confirmed, preparing, or cancelled';
  END IF;

  UPDATE public.orders
  SET
    status = p_new_status,
    courier_id = COALESCE(p_courier_id, courier_id),
    delivery_proof = CASE WHEN p_new_status = 'delivered' AND p_note IS NOT NULL THEN p_note ELSE delivery_proof END,
    rejection_reason = CASE WHEN p_new_status = 'cancelled' AND p_note IS NOT NULL THEN p_note ELSE rejection_reason END,
    updated_at = now()
  WHERE id = p_order_id
  RETURNING * INTO v_order;

  INSERT INTO public.order_status_history(order_id, status, changed_by, note)
  VALUES (p_order_id, p_new_status, auth.uid(), p_note);

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (auth.uid(), v_role, 'order_status_transition', 'orders', p_order_id::text, jsonb_build_object('new_status', p_new_status, 'note', p_note));

  IF v_order.user_id IS NOT NULL THEN
    INSERT INTO public.notifications(user_id, title, body, notif_type, metadata)
    VALUES (
      v_order.user_id,
      'تحديث حالة الطلب ' || v_order.order_ref,
      'أصبحت حالة طلبك الآن: ' || p_new_status,
      'order',
      jsonb_build_object('order_id', v_order.id, 'status', p_new_status)
    );
  END IF;

  RETURN v_order;
END;
$$;

-- Secure RPC 2: Admin-only Atomic Plus+ Balance Adjustment
CREATE OR REPLACE FUNCTION public.adjust_plus_balance_secure(
  p_target_user_id uuid,
  p_delta numeric,
  p_tx_type text,
  p_notes text DEFAULT NULL,
  p_order_id uuid DEFAULT NULL
)
RETURNS numeric
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_new_balance numeric;
BEGIN
  IF NOT public.is_ops_or_admin() THEN
    RAISE EXCEPTION 'Only admin or operations managers can adjust Plus+ balances';
  END IF;

  UPDATE public.profiles
  SET plus_balance = COALESCE(plus_balance, 0) + p_delta
  WHERE id = p_target_user_id
    AND (COALESCE(plus_balance, 0) + p_delta) >= 0
  RETURNING plus_balance INTO v_new_balance;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Insufficient balance or target user not found';
  END IF;

  INSERT INTO public.wallet_transactions(user_id, amount, balance_after, tx_type, reference_order_id, actor_id, notes)
  VALUES (p_target_user_id, p_delta, v_new_balance, p_tx_type, p_order_id, auth.uid(), p_notes);

  INSERT INTO public.audit_logs(actor_id, actor_role, action, entity_type, entity_id, details)
  VALUES (auth.uid(), public.current_user_role(), 'adjust_plus_balance', 'profiles', p_target_user_id::text, jsonb_build_object('delta', p_delta, 'balance_after', v_new_balance, 'tx_type', p_tx_type));

  RETURN v_new_balance;
END;
$$;
