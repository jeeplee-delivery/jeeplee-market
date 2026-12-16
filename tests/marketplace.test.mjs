import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadMarketplace() {
  const fullPath = path.resolve(process.cwd(), 'src/lib/marketplace.ts');
  const src = fs.readFileSync(fullPath, 'utf8');
  const js = src
    .replace(/^export type [\s\S]*?;\s*$/gm, '')
    .replace(/^export interface [\s\S]*?\n\}\s*$/gm, '')
    .replace(/export const (\w+)\s*:\s*[^=]+=/g, 'const $1 =')
    .replace(/export function (\w+)(?:<[^>]+>)?\(([\s\S]*?)\)\s*:\s*[\s\S]*?\{/g, (_, fn, args) => {
      const cleaned = args
        .replace(/:\s*\{[\s\S]*?\}/g, '')
        .replace(/:\s*Record<[^>]+>/g, '').replace(/\??:\s*[^,=)]+/g, '');
      return `function ${fn}(${cleaned}) {`;
    })
    .replace(/\s+as\s+[A-Za-z0-9_<>\[\]| ]+/g, '');

  const exportsCode = [
    'exports.VERTICAL_TEMPLATES = VERTICAL_TEMPLATES;',
    'exports.getVerticalSchema = getVerticalSchema;',
    'exports.validateProductAttributes = validateProductAttributes;',
    'exports.filterAndSortProducts = filterAndSortProducts;',
  ].join('\n');

  const mod = { exports: {} };
  vm.runInNewContext(js + '\n' + exportsCode, { exports: mod.exports, String, Number, Array, Object });
  return mod.exports;
}

const mp = loadMarketplace();

test('Dynamic Marketplace Engine exposes all 9 commercial verticals with attribute schemas', () => {
  const keys = Object.keys(mp.VERTICAL_TEMPLATES);
  assert.equal(keys.length, 9);
  assert.ok(keys.includes('food'));
  assert.ok(keys.includes('fashion'));
  assert.ok(keys.includes('electronics'));
  assert.ok(keys.includes('services'));
});

test('validateProductAttributes enforces required attributes per vertical', () => {
  const fashionMissing = mp.validateProductAttributes('fashion', { size: 'L' });
  assert.equal(fashionMissing.valid, false);
  assert.deepEqual([...fashionMissing.missingFields], ['color']);

  const fashionOk = mp.validateProductAttributes('fashion', { size: 'L', color: 'أسود' });
  assert.equal(fashionOk.valid, true);

  const techMissing = mp.validateProductAttributes('electronics', {});
  assert.equal(techMissing.valid, false);
  assert.deepEqual([...techMissing.missingFields], ['model']);
});

test('filterAndSortProducts filters by availability, price range, and sorts cleanly', () => {
  const catalog = [
    { id: '1', name: 'ساعة ذكية', price: 25000, is_available: true },
    { id: '2', name: 'سماعة', price: 8000, is_available: true },
    { id: '3', name: 'هاتف', price: 90000, is_available: false },
  ];
  const filtered = mp.filterAndSortProducts(catalog, {
    onlyAvailable: true,
    minPrice: 5000,
    maxPrice: 30000,
    sortBy: 'price_asc',
  });
  assert.equal(filtered.length, 2);
  assert.equal(filtered[0].id, '2');
  assert.equal(filtered[1].id, '1');
});

test('Premium White Commerce Design System tokens are applied in globals.css', () => {
  const css = fs.readFileSync(path.resolve(process.cwd(), 'src/app/globals.css'), 'utf8');
  assert.ok(css.includes('--primary: #D90429;'));
  assert.ok(css.includes('--bg: #FFFFFF;'));
  assert.ok(css.includes('color-scheme: light !important;'));
});
