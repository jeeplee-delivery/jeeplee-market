export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  return Math.round(n).toLocaleString('en-US');
}

export function translateAuthError(msg: string): string {
  const lower = (msg || '').toLowerCase();
  if (lower.includes('anonymous sign-ins are disabled')) {
    return 'يرجى إدخال البريد الإلكتروني وكلمة المرور أولاً.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (lower.includes('email not confirmed')) {
    return 'الحساب بانتظار تأكيد البريد الإلكتروني. راجع بريدك أو عطّل خيار Confirm email في Supabase.';
  }
  if (lower.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.';
  }
  if (lower.includes('password should be at least')) {
    return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
  }
  if (lower.includes('unable to validate email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  return msg || 'حدث خطأ أثناء الاتصال بالخادم.';
}

export function translateOrderStatus(status: string): string {
  switch (status) {
    case 'pending': return 'قيد الانتظار';
    case 'confirmed': return 'تم التأكيد';
    case 'preparing': return 'جاري التجهيز';
    case 'on_the_way': return 'في الطريق إليك';
    case 'delivered': return 'تم التوصيل';
    case 'cancelled': return 'ملغي';
    default: return status;
  }
}

export function buildWhatsAppUrl(phone: string, message?: string): string {
  const cleanPhone = String(phone || '').replace(/[^\d]/g, '');
  const base = `https://wa.me/${cleanPhone}`;
  if (!message) return base;
  return `${base}?text=${encodeURIComponent(message)}`;
}

export function openWhatsApp(phone: string, message?: string): void {
  const url = buildWhatsAppUrl(phone, message);
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}
