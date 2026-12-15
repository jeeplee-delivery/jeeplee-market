export type Locale = 'ar' | 'en';

export const TRANSLATIONS: Record<Locale, Record<string, string>> = {
  ar: {
    brandName: 'شركة جيب لي للتوصيل',
    brandShort: 'جيب لي',
    tagline: 'توصيل سريع في سيئون والغرفة وتريس والحوطة وشبام',
    currency: 'ريال',
    home: 'الرئيسية',
    stores: 'المتاجر',
    orders: 'الطلبات',
    account: 'حسابي',
    trackOrder: 'تتبع طلبك',
    courierPortal: 'بوابة المندوب',
    storePortal: 'بوابة المتجر',
    adminPortal: 'لوحة الإدارة',
    searchPlaceholder: 'ابحث عن مطعم، متجر، وجبة، أو خدمة...',
    openNow: 'مفتوح الآن',
    closedNow: 'مغلق حالياً',
    status_pending: 'تم استلام الطلب',
    status_confirmed: 'تم تأكيد الطلب',
    status_preparing: 'جاري تجهيز الطلب',
    status_assigned: 'تم تعيين المندوب',
    status_on_the_way: 'المندوب في الطريق',
    status_delivered: 'تم تسليم الطلب',
    status_cancelled: 'تم إلغاء الطلب',
    loginRequired: 'يرجى تسجيل الدخول للمتابعة',
    unauthorizedTitle: 'صلاحيات غير كافية',
    unauthorizedDesc: 'حسابك الحالي لا يملك صلاحية الوصول إلى هذه البوابة. تواصل مع إدارة جيب لي لمنح الصلاحية المناسبة.',
    backToStorefront: 'العودة إلى منصة العميل',
    loading: 'جاري التحميل...',
    noData: 'لا توجد بيانات حالياً',
    save: 'حفظ',
    cancel: 'إلغاء',
    refresh: 'تحديث',
  },
  en: {
    brandName: 'Jeep Lee Delivery Company',
    brandShort: 'Jeep Lee',
    tagline: 'Fast delivery across Seiyun, Al-Ghurfah, Taris, Al-Hawtah & Shibam',
    currency: 'YER',
    home: 'Home',
    stores: 'Stores',
    orders: 'Orders',
    account: 'Account',
    trackOrder: 'Track Order',
    courierPortal: 'Courier Portal',
    storePortal: 'Store Portal',
    adminPortal: 'Admin Dashboard',
    searchPlaceholder: 'Search restaurants, stores, items, or services...',
    openNow: 'Open Now',
    closedNow: 'Currently Closed',
    status_pending: 'Order Received',
    status_confirmed: 'Order Confirmed',
    status_preparing: 'Preparing Order',
    status_assigned: 'Courier Assigned',
    status_on_the_way: 'Courier On The Way',
    status_delivered: 'Order Delivered',
    status_cancelled: 'Order Cancelled',
    loginRequired: 'Please sign in to continue',
    unauthorizedTitle: 'Insufficient Permissions',
    unauthorizedDesc: 'Your current account does not have permission to access this portal. Contact Jeep Lee operations.',
    backToStorefront: 'Back to Customer Platform',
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
