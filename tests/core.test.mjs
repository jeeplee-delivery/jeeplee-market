import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

function loadTsModule(relPath) {
  const fullPath = path.resolve(process.cwd(), relPath);
  const src = fs.readFileSync(fullPath, 'utf8');
  // Strip simple TS type annotations so Node 18 can execute the exact source files
  const js = src
    .replace(/export function (\w+)\(([^)]*)\): [^{]+ \{/g, (_, fn, args) => {
      const cleanArgs = args.replace(/\??:\s*[^,)]+/g, '');
      return `function ${fn}(${cleanArgs}) {`;
    });
  const fns = [...src.matchAll(/export function (\w+)/g)].map(m => `exports.${m[1]} = ${m[1]};`).join("\n");
  const mod = { exports: {} };
  vm.runInNewContext(js + "\n" + fns, { exports: mod.exports, window: undefined, encodeURIComponent, Number, String });
  return mod.exports;
}

const formatters = loadTsModule('src/lib/formatters.ts');
const validation = loadTsModule('src/lib/validation.ts');

test('formatNumber formats numbers cleanly and guards non-finite values', () => {
  assert.equal(formatters.formatNumber(1500), '1,500');
  assert.equal(formatters.formatNumber(1499.6), '1,500');
  assert.equal(formatters.formatNumber(Number.NaN), '0');
});

test('translateOrderStatus translates known statuses to Arabic', () => {
  assert.equal(formatters.translateOrderStatus('pending'), 'قيد الانتظار');
  assert.equal(formatters.translateOrderStatus('on_the_way'), 'في الطريق إليك');
  assert.equal(formatters.translateOrderStatus('delivered'), 'تم التوصيل');
});

test('buildWhatsAppUrl sanitizes phone digits and encodes message', () => {
  assert.equal(
    formatters.buildWhatsAppUrl('+967 782-910-820', 'مرحبا بك'),
    'https://wa.me/967782910820?text=%D9%85%D8%B1%D8%AD%D8%A8%D8%A7%20%D8%A8%D9%83'
  );
  assert.equal(formatters.buildWhatsAppUrl('967782910820'), 'https://wa.me/967782910820');
});

test('Yemeni phone normalization and validation', () => {
  assert.equal(validation.normalizeYemeniPhone('+967 773 709 099'), '773709099');
  assert.equal(validation.normalizeYemeniPhone('00967782910820'), '782910820');
  assert.equal(validation.isValidYemeniPhone('773709099'), true);
  assert.equal(validation.isValidYemeniPhone('+967782910820'), true);
  assert.equal(validation.isValidYemeniPhone('12345'), false);
});

test('email and password validation', () => {
  assert.equal(validation.isValidEmail('user@example.com'), true);
  assert.equal(validation.isValidEmail('bad-email'), false);
  assert.equal(validation.validatePassword('12345'), 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
  assert.equal(validation.validatePassword('123456'), null);
});
