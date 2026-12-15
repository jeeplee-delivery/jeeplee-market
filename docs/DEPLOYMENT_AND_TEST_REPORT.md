# دليل النشر وتقرير الاختبارات — Deployment & QA Report

## 1. خطوات النشر (Termux + GitHub + Vercel + Android APK)
1. **تطبيق ترحيلات قاعدة البيانات (مرة واحدة)**:
   - افتح Supabase Dashboard ← SQL Editor.
   - نفّذ الملفات بالترتيب: `001_unified_schema_extensions.sql` ← `002_rls_and_secure_rpcs.sql` ← `003_seed_hadramout_zones_reference.sql`.
2. **نشر الكود من Termux**:
   - فك الضغط داخل `~/jeeplee-market` ثم تشغيل `npm test` ثم `git push origin main`.
   - يقوم GitHub Actions تلقائياً ببناء `npm test` + `next build` + `cap sync android` + `assembleRelease` (بالمفتاح الدائم من GitHub Secrets).
   - يقوم Vercel تلقائياً بنشر الموقع والـ PWA من فرع `main`.

## 2. نطاق الاختبارات الآلية (`npm test`)
- `tests/core.test.mjs`: تنسيق الأرقام، حالات الطلب، روابط واتساب، أرقام الهاتف اليمنية، والتحقق من البريد وكلمة المرور.
- `tests/platform.test.mjs`:
  - البحث العربي الذكي وتطبيع الحروف وترتيب المتاجر المفتوحة أولاً.
  - محرك السلة: منع خلط المتاجر، حساب الإضافات، الكوبونات (نسبة + حد أقصى + حد أدنى)، ورصيد بلس+.
  - نظام الصلاحيات RBAC وآلة حالات الطلبات لجميع الأدوار.
  - محرك تعدد اللغات (RTL/LTR والعربية/الإنجليزية وتنسيق العملة).
