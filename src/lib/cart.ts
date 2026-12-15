import type { CartItem, CouponRecord } from './types';

export interface CartValidationResult {
  allowed: boolean;
  reason?: string;
  conflictingStoreName?: string;
}

export interface CartTotals {
  subtotal: number;
  deliveryFee: number;
  discountAmount: number;
  plusUsed: number;
  finalTotal: number;
}

export function buildCartItemKey(
  productId: string,
  variantLabel: string = '',
  addonIds: string[] = []
): string {
  const sortedAddons = [...addonIds].sort().join(',');
  return `${productId}::${variantLabel.trim()}::${sortedAddons}`;
}

export function canAddToCart(
  currentCart: CartItem[],
  incomingStoreId: string,
  allowMultiStore: boolean = false
): CartValidationResult {
  if (allowMultiStore || currentCart.length === 0) {
    return { allowed: true };
  }
  const existingStoreId = currentCart[0].storeId;
  if (existingStoreId && incomingStoreId && existingStoreId !== incomingStoreId) {
    return {
      allowed: false,
      reason: 'لا يمكن خلط منتجات من متاجر مختلفة في نفس الطلب. أفرغ السلة أولاً أو أكمل الطلب الحالي.',
      conflictingStoreName: currentCart[0].storeName,
    };
  }
  return { allowed: true };
}

export function calculateItemUnitTotal(item: CartItem): number {
  const base = Number(item.unitPrice) || 0;
  const addonsSum = (item.addons || []).reduce((acc, a) => acc + (Number(a.price) || 0), 0);
  return Math.max(0, base + addonsSum);
}

export function calculateCouponDiscount(subtotal: number, coupon: CouponRecord | null): number {
  if (!coupon || !coupon.is_active || subtotal <= 0) return 0;
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < Date.now()) return 0;
  if (subtotal < (Number(coupon.min_order_amount) || 0)) return 0;

  let discount = 0;
  if (coupon.discount_type === 'percent') {
    discount = (subtotal * Number(coupon.discount_value || 0)) / 100;
    if (coupon.max_discount_amount != null) {
      discount = Math.min(discount, Number(coupon.max_discount_amount));
    }
  } else {
    discount = Number(coupon.discount_value || 0);
  }
  return Math.max(0, Math.min(subtotal, Math.round(discount)));
}

export function calculateCartTotals(params: {
  items: CartItem[];
  deliveryFee: number;
  coupon?: CouponRecord | null;
  plusBalance?: number;
  usePlusBalance?: boolean;
}): CartTotals {
  const subtotal = params.items.reduce(
    (sum, item) => sum + calculateItemUnitTotal(item) * Math.max(1, Math.floor(item.qty || 1)),
    0
  );
  const deliveryFee = Math.max(0, Number(params.deliveryFee) || 0);
  const discountAmount = calculateCouponDiscount(subtotal, params.coupon ?? null);
  const prePlusTotal = Math.max(0, subtotal - discountAmount + deliveryFee);
  const availablePlus = Math.max(0, Number(params.plusBalance) || 0);
  const plusUsed = params.usePlusBalance ? Math.min(availablePlus, prePlusTotal) : 0;
  const finalTotal = Math.max(0, prePlusTotal - plusUsed);

  return {
    subtotal,
    deliveryFee,
    discountAmount,
    plusUsed,
    finalTotal,
  };
}

export function generateIdempotencyKey(userId: string | null, items: CartItem[]): string {
  const sig = items
    .map((i) => `${i.productId}:${i.qty}:${i.variantLabel}`)
    .sort()
    .join('|');
  const bucket = Math.floor(Date.now() / 15000); // 15s dedup window
  return `jl_${userId || 'guest'}_${bucket}_${sig.length}`;
}
