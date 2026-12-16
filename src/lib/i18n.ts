export type Locale = 'ar' | 'en';

export const TRANSLATIONS: Record<Locale, Record<string, string>> = {
  ar: {
    brandName: 'جيب لي ماركت — JEEPLEE MARKET',
    brandShort: 'جيب لي ماركت',
    tagline: 'كل ما تحتاجه. في مكان واحد.',
    currency: 'ريال',
    home: 'الرئيسية',
    stores: 'المتاجر',
    orders: 'الطلبات',
    account: 'حسابي',
    trackOrder: 'تتبع طلبك',
    courierPortal: 'بوابة المندوب',
    storePortal: 'بوابة التاجر',
    adminPortal: 'لوحة الإدارة',
    searchPlaceholder: 'ابحث عن متجر، منتج، قسم، أو خدمة...',
    openNow: 'مفتوح الآن',
    closedNow: 'مغلق حالياً',
    status_pending: 'بانتظار التأكيد',
    status_confirmed: 'تم التأكيد',
    status_preparing: 'قيد التجهيز',
    status_assigned: 'جاهز للاستلام / تم تعيين المندوب',
    status_on_the_way: 'مع المندوب في الطريق',
    status_delivered: 'تم التسليم',
    status_cancelled: 'ملغي',
    loginRequired: 'يرجى تسجيل الدخول للمتابعة',
    unauthorizedTitle: 'صلاحيات غير كافية',
    unauthorizedDesc: 'حسابك الحالي لا يملك صلاحية الوصول إلى هذه البوابة. تواصل مع إدارة جيب لي ماركت لمنح الصلاحية المناسبة.',
    backToStorefront: 'العودة إلى جيب لي ماركت',
    loading: 'جاري التحميل...',
    noData: 'لا توجد بيانات حالياً',
    save: 'حفظ',
    cancel: 'إلغاء',
    refresh: 'تحديث',
  },
  en: {
    brandName: 'JEEPLEE MARKET',
    brandShort: 'JeepLee Market',
    tagline: 'Everything you need. In one place.',
    currency: 'YER',
    home: 'Home',
    stores: 'Stores',
    orders: 'Orders',
    account: 'Account',
    trackOrder: 'Track Order',
    courierPortal: 'Courier Portal',
    storePortal: 'Merchant Portal',
    adminPortal: 'Admin Dashboard',
    searchPlaceholder: 'Search stores, products, categories, or services...',
    openNow: 'Open Now',
    closedNow: 'Currently Closed',
    status_pending: 'Pending Confirmation',
    status_confirmed: 'Confirmed',
    status_preparing: 'Preparing',
    status_assigned: 'Ready / Courier Assigned',
    status_on_the_way: 'Out for Delivery',
    status_delivered: 'Delivered',
    status_cancelled: 'Cancelled',
    loginRequired: 'Please sign in to continue',
    unauthorizedTitle: 'Insufficient Permissions',
    unauthorizedDesc: 'Your current account does not have permission to access this portal. Contact JeepLee Market administration.',
    backToStorefront: 'Back to JeepLee Market',
    loading: 'Loading...',
    noData: 'No records available',
    save: 'Save',
    cancel: 'Cancel',
    refresh: 'Refresh',
  },
};

export function getDirection(locale: Locale): 'rtl' | 'ltr' {
  return locale === 'ar' ? 'rtl' : 'ltr';
}

export function t(locale: Locale, key: string): string {
  return TRANSLATIONS[locale]?.[key] ?? TRANSLATIONS.ar[key] ?? key;
}

export function translateOrderStatusLocalized(status: string, locale: Locale = 'ar'): string {
  const key = `status_${status}`;
  return TRANSLATIONS[locale]?.[key] ?? status;
}

export function formatCurrencyLocalized(amount: number, locale: Locale = 'ar'): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const formatted = safe.toLocaleString('en-US');
  return `${formatted} ${t(locale, 'currency')}`;
}
