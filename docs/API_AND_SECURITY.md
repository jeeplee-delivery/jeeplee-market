# توثيق واجهات البيانات والأمان — API & Security Report

## 1. دوال الخادم الآمنة (Supabase PostgreSQL RPCs)
| الدالة | الصلاحية المطلوبة | الوظيفة |
|---|---|---|
| `public.current_user_role()` | Authenticated | تُرجع دور المستخدم المعتمد من جدول `profiles` على مستوى قاعدة البيانات. |
| `public.transition_order_status_secure(p_order_id, p_new_status, p_note, p_courier_id)` | `admin`, `super_admin`, `operations_manager`, `store_manager`, `courier` | تتحقق من الدور وتحدّث حالة الطلب وتوثّق السجل في `order_status_history` و `audit_logs` وترسل إشعاراً للعميل. |
| `public.adjust_plus_balance_secure(p_target_user_id, p_delta, p_tx_type, p_notes, p_order_id)` | `admin`, `super_admin`, `operations_manager` | تعديل ذري (Atomic) لرصيد بلس+ مع قيد غير قابل للتعديل في `wallet_transactions`. |

## 2. تقرير الأمان (Security Report)
- **RLS (Row Level Security)**: مفعّل في `002_rls_and_secure_rpcs.sql` على `profiles`, `addresses`, `orders`, `order_items`, `order_status_history`, `wallet_transactions`, `notifications`, `support_tickets`, `audit_logs`, `courier_profiles`.
- **منع تصعيد الصلاحيات والتلاعب بالرصيد**: لا يستطيع العميل تعديل حقل `role` أو `plus_balance` في جدول `profiles`.
- **حماية المفاتيح**: لا يوجد أي `SUPABASE_SERVICE_ROLE_KEY` في كود الواجهة الأمامية؛ متغيرات البيئة العامة موثقة في `.env.example`.
- **حماية الروابط الخارجية**: جميع روابط واتساب والخرائط تُفتح بـ `noopener,noreferrer`.
- **ما يتطلب تفعيلًا خارجيًا من الإدارة**:
  1. تطبيق ملفات `supabase/migrations/001..003` في Supabase SQL Editor بعد أخذ نسخة احتياطية.
  2. تعيين أدوار الموظفين (`admin`, `operations_manager`, `store_manager`, `courier`) في جدول `profiles` وربط `stores.owner_user_id`.
  3. ربط مزودي Push Notifications أو WhatsApp Business API عند الرغبة بالإرسال الآلي خارج تطبيق واتساب.
