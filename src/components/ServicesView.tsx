'use client';

import { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { SITE_DEFAULTS } from '@/lib/defaults';
import { formatNumber, openWhatsApp } from '@/lib/formatters';
import type { Locale } from '@/lib/i18n';
import type { Zone } from '@/lib/types';

interface ServicesViewProps {
  locale: Locale;
  userId: string | null;
  defaultName: string;
  defaultPhone: string;
  zones: Zone[];
  onNotify: (msg: string) => void;
  onOrderSaved: () => void;
}

export function ServicesView({
  locale,
  userId,
  defaultName,
  defaultPhone,
  zones,
  onNotify,
  onOrderSaved,
}: ServicesViewProps) {
  const [mode, setMode] = useState<'special' | 'parcel' | 'finance'>('special');
  const [name, setName] = useState(defaultName);
  const [phone, setPhone] = useState(defaultPhone);
  const [zoneId, setZoneId] = useState(zones[0]?.id || '');
  const [pickup, setPickup] = useState('');
  const [address, setAddress] = useState('');
  const [details, setDetails] = useState('');
  const [finType, setFinType] = useState('إيداع بنكي / محفظة');
  const [finAmount, setFinAmount] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!name.trim()) {
      onNotify(locale === 'ar' ? 'يرجى إدخال الاسم' : 'Please enter your name');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'finance') {
        if (!finAmount.trim()) {
          onNotify(locale === 'ar' ? 'يرجى إدخال المبلغ' : 'Please enter the amount');
          return;
        }
        await supabase.from('finance_requests').insert({
          user_id: userId,
          customer_name: name.trim(),
          customer_phone: phone.trim() || null,
          service_type: finType,
          amount_text: finAmount.trim(),
          location_text: address.trim(),
          notes: details.trim(),
        });
        const msg = [
          `🏦 *طلب خدمة مالية — جيب لي ماركت*`,
          `👤 الاسم: ${name.trim()}`,
          phone.trim() ? `📱 الجوال: ${phone.trim()}` : '',
          `💼 الخدمة: ${finType}`,
          `💵 المبلغ: ${finAmount.trim()}`,
          address.trim() ? `📍 الموقع: ${address.trim()}` : '',
          details.trim() ? `📝 ملاحظات: ${details.trim()}` : '',
        ]
          .filter(Boolean)
          .join('\n');
        openWhatsApp(SITE_DEFAULTS.whatsappFinance, msg);
        setFinAmount('');
        setDetails('');
        onNotify(locale === 'ar' ? 'تم تسجيل طلب الخدمة المالية بنجاح' : 'Financial request submitted');
      } else {
        if (!details.trim()) {
          onNotify(locale === 'ar' ? 'يرجى كتابة تفاصيل الطلب' : 'Please enter request details');
          return;
        }
        const zone = zones.find((z) => z.id === zoneId);
        const prefix = mode === 'parcel' ? 'JLP' : 'JLS';
        const ref = `${prefix}-${Date.now().toString().slice(-6)}`;
        const label = mode === 'parcel' ? 'طرد / مشوار شخصي' : 'طلب خاص';

        await supabase.from('orders').insert({
          order_ref: ref,
          user_id: userId,
          zone_id: zone?.id ?? null,
          zone_name: zone?.name ?? '',
          customer_name: name.trim(),
          customer_phone: phone.trim() || 'غير مضاف',
          address_text: address.trim(),
          payment_method: 'cash',
          subtotal: 0,
          delivery_fee: zone ? Number(zone.delivery_fee) : 0,
          total: zone ? Number(zone.delivery_fee) : 0,
          notes: `${label}${pickup.trim() ? ` | استلام من: ${pickup.trim()}` : ''} | ${details.trim()}`,
          status: 'pending',
        });

        const msg = [
          `📦 *${label} — جيب لي ماركت*`,
          `🆔 المرجع: *${ref}*`,
          `👤 الاسم: ${name.trim()}`,
          phone.trim() ? `📱 الجوال: ${phone.trim()}` : '',
          zone ? `📍 المنطقة: ${zone.name} (${formatNumber(zone.delivery_fee)} ريال)` : '',
          pickup.trim() ? `🚩 الاستلام من: ${pickup.trim()}` : '',
          address.trim() ? `🏠 التسليم إلى: ${address.trim()}` : '',
          `📝 التفاصيل:\n${details.trim()}`,
        ]
          .filter(Boolean)
          .join('\n');
        openWhatsApp(SITE_DEFAULTS.whatsappOrders, msg);
        setDetails('');
        setPickup('');
        onOrderSaved();
        onNotify(locale === 'ar' ? `تم تسجيل الطلب ${ref}` : `Order ${ref} submitted`);
      }
    } catch {
      onNotify(locale === 'ar' ? 'تعذر إرسال الطلب حالياً' : 'Could not submit request');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="jm-section">
      <div className="jm-section-head">
        <h2 className="jm-section-title">
          {locale === 'ar' ? 'الخدمات والطلبات الخاصة' : 'Services & Concierge'}
        </h2>
      </div>

      <div className="jm-pills-row">
        <button type="button" className={`jm-pill ${mode === 'special' ? 'is-active' : ''}`} onClick={() => setMode('special')}>
          {locale === 'ar' ? '🛍️ طلب خاص' : '🛍️ Special Order'}
        </button>
        <button type="button" className={`jm-pill ${mode === 'parcel' ? 'is-active' : ''}`} onClick={() => setMode('parcel')}>
          {locale === 'ar' ? '📦 طرد / مشوار' : '📦 Parcel / Ride'}
        </button>
        <button type="button" className={`jm-pill ${mode === 'finance' ? 'is-active' : ''}`} onClick={() => setMode('finance')}>
          {locale === 'ar' ? '🏦 خدمات مالية' : '🏦 Financial'}
        </button>
      </div>

      <form onSubmit={handleSubmit} className="jm-card" style={{ display: 'grid', gap: 12 }}>
        <input
          className="jm-input"
          placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full name'}
          value={name}
          onChange={(e) => setName(e.target.value)}
          required
        />
        <input
          className="jm-input"
          type="tel"
          placeholder={locale === 'ar' ? 'رقم الجوال' : 'Phone number'}
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
        />

        {mode === 'finance' ? (
          <>
            <select className="jm-select" value={finType} onChange={(e) => setFinType(e.target.value)}>
              <option value="إيداع بنكي / محفظة">إيداع بنكي / محفظة</option>
              <option value="حوالة مالية">حوالة مالية</option>
              <option value="سداد فواتير">سداد فواتير</option>
            </select>
            <input
              className="jm-input"
              placeholder={locale === 'ar' ? 'المبلغ المطلوب وتفاصيل الحساب' : 'Amount & details'}
              value={finAmount}
              onChange={(e) => setFinAmount(e.target.value)}
              required
            />
          </>
        ) : (
          <>
            <select className="jm-select" value={zoneId} onChange={(e) => setZoneId(e.target.value)}>
              <option value="">{locale === 'ar' ? 'اختر منطقة التوصيل' : 'Select delivery zone'}</option>
              {zones.map((z) => (
                <option key={z.id} value={z.id}>
                  {z.name} — {formatNumber(z.delivery_fee)} {locale === 'ar' ? 'ريال' : 'YER'}
                </option>
              ))}
            </select>
            {mode === 'parcel' && (
              <input
                className="jm-input"
                placeholder={locale === 'ar' ? 'موقع الاستلام (من أين؟)' : 'Pickup location'}
                value={pickup}
                onChange={(e) => setPickup(e.target.value)}
              />
            )}
          </>
        )}

        <input
          className="jm-input"
          placeholder={locale === 'ar' ? 'العنوان / أقرب معلم' : 'Delivery address / landmark'}
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
        <textarea
          className="jm-textarea"
          rows={3}
          placeholder={
            mode === 'finance'
              ? locale === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional notes (optional)'
              : locale === 'ar' ? 'اكتب تفاصيل الطلب أو الطرد المطلوب...' : 'Describe your request...'
          }
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          required={mode !== 'finance'}
        />

        <button type="submit" className="jm-btn-primary" disabled={busy}>
          {busy
            ? locale === 'ar' ? 'جاري الإرسال...' : 'Submitting...'
            : locale === 'ar' ? 'تأكيد وإرسال الطلب' : 'Submit Request'}
        </button>
      </form>
    </section>
  );
}
