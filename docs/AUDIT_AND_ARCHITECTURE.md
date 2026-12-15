# تقرير الفحص الشامل والهيكل التقني — JEEPLEE ONE PLATFORM

## 1. ملخص الفحص (Phase 1: Audit & Discovery)
تم فحص مشروع `jeeplee-market` الفعلي قبل إجراء أي تعديل:
- **التقنيات الموجودة**: Next.js `14.2.15` (`output: 'export'` للتوافق مع Capacitor)، React `18.3.1`، TypeScript `5.6.2`، `@supabase/supabase-js` `2.45.4`، `@capacitor/android` و `@capacitor/core` `6.1.2`.
- **جداول Supabase المستخدمة فعلياً في الكود**: `market_sections`, `zones`, `stores`, `products`, `ad_banners`, `profiles`, `addresses`, `orders`, `order_items`, `finance_requests`.
- **الوظائف المكتملة سابقاً**: تصفح المتاجر والمنتجات، سلة أساسية، تسجيل الطلبات وحفظها في Supabase + واتساب، المصادقة (`signInWithPassword` / `signUp` / `resetPasswordForEmail`)، تحديثات Realtime لطلبات العميل، توقيع Android Release دائم في `.github/workflows/build-apk.yml`.
- **الفجوات التي تمت معالجتها في v13**:
  1. غياب بوابات مستقلة للمندوبين والمتاجر والإدارة وصفحة التتبع المستقلة (تم بناؤها في `/track`, `/courier`, `/store-portal`, `/admin`).
  2. البحث كان حساساً لاختلافات الحروف العربية (`أ/إ/آ`، `ة/ه`، `ى/ي`) (تم بناء `src/lib/search.ts`).
  3. غياب محرك سلة موحد يدعم منع خلط المتاجر، الإضافات، الكوبونات، ومنع تكرار الطلب (تم بناء `src/lib/cart.ts`).
  4. غياب محرك تعدد لغات عربي/إنجليزي `RTL/LTR` (تم بناء `src/lib/i18n.ts`).
  5. غياب طبقة صلاحيات RBAC موحدة وملفات SQL Migrations محمية بـ RLS و RPCs آمنة (تم بناء `src/lib/rbac.ts` و `supabase/migrations/001..003`).

## 2. المخاطر التقنية وخطط المعالجة
- **حماية رصيد جيب لي بلس+ والأسعار**: تم منع تعديل `role` و `plus_balance` من المتصفح عبر سياسة RLS في `002_rls_and_secure_rpcs.sql` وحصر تعديل الرصيد بدالة `adjust_plus_balance_secure`.
- **عدم كسر تطبيق Android الحالي**: الإبقاء على `output: 'export'` وعلى جميع الجداول والحقول القائمة دون حذف أو إعادة تسمية، مع جعل كل الترحيلات إضافية (`ADD COLUMN IF NOT EXISTS` / `CREATE TABLE IF NOT EXISTS`).
