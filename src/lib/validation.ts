export function isValidEmail(email: string): boolean {
  const trimmed = String(email || '').trim();
  if (!trimmed || trimmed.length > 254) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(trimmed);
}

export function normalizeYemeniPhone(raw: string): string {
  const digits = String(raw || '').replace(/[^\d]/g, '');
  if (digits.startsWith('967') && digits.length >= 12) {
    return digits.slice(3);
  }
  if (digits.startsWith('00967') && digits.length >= 14) {
    return digits.slice(5);
  }
  return digits;
}

export function isValidYemeniPhone(raw: string): boolean {
  const local = normalizeYemeniPhone(raw);
  return /^7[01378]\d{7}$/.test(local);
}

export function validatePassword(password: string): string | null {
  if (!password || password.length < 6) {
    return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
  }
  return null;
}
