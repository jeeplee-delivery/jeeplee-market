import type { AppRole, OrderStatus } from './types';

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'pending',
  'confirmed',
  'preparing',
  'assigned',
  'on_the_way',
  'delivered',
];

export const VALID_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'assigned', 'cancelled'],
  preparing: ['assigned', 'on_the_way', 'cancelled'],
  assigned: ['on_the_way', 'cancelled'],
  on_the_way: ['delivered', 'cancelled'],
  delivered: [],
  cancelled: [],
};

export function normalizeRole(role: string | null | undefined): AppRole {
  const r = String(role || 'customer').toLowerCase().trim();
  if (
    r === 'super_admin' ||
    r === 'admin' ||
    r === 'operations_manager' ||
    r === 'store_manager' ||
    r === 'courier' ||
    r === 'customer'
  ) {
    return r;
  }
  return 'customer';
}

export function canAccessPortal(
  role: string | null | undefined,
  portal: 'admin' | 'store' | 'courier' | 'customer'
): boolean {
  const r = normalizeRole(role);
  if (portal === 'customer') return true;
  if (r === 'super_admin' || r === 'admin') return true;
  if (portal === 'admin') return r === 'operations_manager';
  if (portal === 'courier') return r === 'courier' || r === 'operations_manager';
  if (portal === 'store') return r === 'store_manager' || r === 'operations_manager';
  return false;
}

export function canTransitionOrderStatus(
  role: string | null | undefined,
  fromStatus: OrderStatus,
  toStatus: OrderStatus
): boolean {
  const r = normalizeRole(role);
  const allowedNext = VALID_TRANSITIONS[fromStatus] || [];
  if (!allowedNext.includes(toStatus)) return false;

  if (r === 'super_admin' || r === 'admin' || r === 'operations_manager') {
    return true;
  }
  if (r === 'store_manager') {
    return toStatus === 'confirmed' || toStatus === 'preparing' || toStatus === 'cancelled';
  }
  if (r === 'courier') {
    return toStatus === 'on_the_way' || toStatus === 'delivered';
  }
  return false;
}

export function getOrderStepIndex(status: string): number {
  const idx = ORDER_STATUS_SEQUENCE.indexOf(status as OrderStatus);
  return idx >= 0 ? idx : 0;
}
