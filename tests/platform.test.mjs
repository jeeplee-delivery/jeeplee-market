import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadTsLib(relPath) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(fullPath, 'utf8');

  // Lightweight TS strip compatible with Node 18 built-in test runner
  let js = src
    .replace(/^import type .*$/gm, '')
    .replace(/^export type [\s\S]*?;\s*$/gm, '')
    .replace(/^export interface [\s\S]*?\n\}\s*$/gm, '')
    .replace(/export const (\w+)\s*:\s*[^=]+=/g, 'const $1 =')
    .replace(/export function (\w+)(?:<[^>]+>)?\(([\s\S]*?)\)\s*:\s*[^{]+\{/g, (_, fn, args) => {
      const cleaned = args
        .replace(/:\s*\{[\s\S]*?\}/g, '')
        .replace(/\??:\s*[^,=)]+/g, '');
      return `function ${fn}(${cleaned}) {`;
    })
    .replace(/\s+as\s+[A-Za-z0-9_<>\[\]| ]+/g, '');

  const exportedFns = [...src.matchAll(/export function (\w+)/g)].map((m) => `exports.${m[1]} = ${m[1]};`);
  const exportedConsts = [...src.matchAll(/export const (\w+)/g)].map((m) => `exports.${m[1]} = ${m[1]};`);

  const mod = { exports: {} };
  vm.runInNewContext(js + '\n' + [...exportedConsts, ...exportedFns].join('\n'), {
    exports: mod.exports,
    Number,
    String,
    Math,
    Date,
    Array,
    Object,
  });
  return mod.exports;
}

const search = loadTsLib('src/lib/search.ts');
const cart = loadTsLib('src/lib/cart.ts');
const rbac = loadTsLib('src/lib/rbac.ts');
const i18n = loadTsLib('src/lib/i18n.ts');

test('Arabic search normalizes hamza, taa-marbuta, yaa, and tashkeel', () => {
  assert.equal(search.normalizeArabicText('أبو نَايف'), 'ابو نايف');
  assert.equal(search.normalizeArabicText('الغرفة'), 'الغرفه');
  assert.equal(search.normalizeArabicText('مصطفى'), 'مصطفي');
  assert.equal(search.matchesArabicQuery('مطعم ساندوتش — فرع الغرفة', 'الغرفه ساندوتش'), true);
  assert.equal(search.matchesArabicQuery('ستار بيتزا — فرع سيئون', 'سيين'), false);
});

test('searchStores prioritizes open stores above closed stores', () => {
  const stores = [
    { id: '1', name: 'مطعم مغلق', section_id: 'food', is_open: false },
    { id: '2', name: 'مطعم مفتوح', section_id: 'food', is_open: true },
  ];
  const res = search.searchStores(stores, 'مطعم', 'food');
  assert.equal(res[0].id, '2');
  assert.equal(res[1].id, '1');
});

test('Cart engine enforces single-store guard unless multi-store is allowed', () => {
  const existing = [{ key: 'k1', storeId: 'store_1', storeName: 'بو نايف', productId: 'p1', name: 'دجاج', variantLabel: '', unitPrice: 3000, qty: 1 }];
  const blocked = cart.canAddToCart(existing, 'store_2', false);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.conflictingStoreName, 'بو نايف');
  const allowedSame = cart.canAddToCart(existing, 'store_1', false);
  assert.equal(allowedSame.allowed, true);
});

test('Cart engine calculates addons, percentage coupons with cap, and Plus+ balance accurately', () => {
  const items = [
    {
      key: 'k1',
      storeId: 'store_1',
      storeName: 'ستار بيتزا',
      productId: 'p1',
      name: 'بيتزا',
      variantLabel: 'وسط',
      unitPrice: 4000,
      qty: 2,
      addons: [{ id: 'a1', name: 'جبن إضافي', price: 500 }],
    },
  ];
  const coupon = {
    id: 'c1',
    code: 'SAVE10',
    discount_type: 'percent',
    discount_value: 10,
    min_order_amount: 5000,
    max_discount_amount: 800,
    is_active: true,
    expires_at: null,
  };
  const totals = cart.calculateCartTotals({
    items,
    deliveryFee: 1500,
    coupon,
    plusBalance: 2000,
    usePlusBalance: true,
  });
  // (4000 + 500) * 2 = 9000; 10% = 900 capped at 800; + 1500 delivery = 9700; - 2000 plus = 7700
  assert.equal(totals.subtotal, 9000);
  assert.equal(totals.discountAmount, 800);
  assert.equal(totals.plusUsed, 2000);
  assert.equal(totals.finalTotal, 7700);
});

test('RBAC enforces portal access and valid order status transitions', () => {
  assert.equal(rbac.canAccessPortal('customer', 'admin'), false);
  assert.equal(rbac.canAccessPortal('customer', 'courier'), false);
  assert.equal(rbac.canAccessPortal('courier', 'courier'), true);
  assert.equal(rbac.canAccessPortal('courier', 'admin'), false);
  assert.equal(rbac.canAccessPortal('store_manager', 'store'), true);
  assert.equal(rbac.canAccessPortal('operations_manager', 'admin'), true);
  assert.equal(rbac.canAccessPortal('super_admin', 'admin'), true);

  assert.equal(rbac.canTransitionOrderStatus('courier', 'assigned', 'on_the_way'), true);
  assert.equal(rbac.canTransitionOrderStatus('courier', 'pending', 'confirmed'), false);
  assert.equal(rbac.canTransitionOrderStatus('store_manager', 'pending', 'confirmed'), true);
  assert.equal(rbac.canTransitionOrderStatus('store_manager', 'on_the_way', 'delivered'), false);
  assert.equal(rbac.canTransitionOrderStatus('customer', 'pending', 'confirmed'), false);
});

test('Bilingual i18n handles RTL/LTR directions, labels, and currency formatting', () => {
  assert.equal(i18n.getDirection('ar'), 'rtl');
  assert.equal(i18n.getDirection('en'), 'ltr');
  assert.equal(i18n.translateOrderStatusLocalized('on_the_way', 'ar'), 'مع المندوب في الطريق');
  assert.equal(i18n.translateOrderStatusLocalized('on_the_way', 'en'), 'Out for Delivery');
  assert.equal(i18n.formatCurrencyLocalized(3500, 'ar'), '3,500 ريال');
  assert.equal(i18n.formatCurrencyLocalized(3500, 'en'), '3,500 YER');
});
