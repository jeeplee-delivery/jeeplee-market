'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { PortalHeader } from '@/components/PortalHeader';
import { ORDER_STATUS_SEQUENCE, getOrderStepIndex } from '@/lib/rbac';
import { Locale, formatCurrencyLocalized, translateOrderStatusLocalized } from '@/lib/i18n';
import { openWhatsApp } from '@/lib/formatters';
import { SITE_DEFAULTS } from '@/lib/defaults';
import type { OrderItemRecord, OrderRecord } from '@/lib/types';

export default function TrackOrderPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [orderRefQuery, setOrderRefQuery] = useState('');
  const [myOrders, setMyOrders] = useState<OrderRecord[]>([]);
  const [activeOrder, setActiveOrder] = useState<OrderRecord | null>(null);
  const [orderItems, setOrderItems] = useState<OrderItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    let active = true;
    async function init() {
      setLoading(true);
      const { data: sessionData } = await supabase.auth.getSession();
      const uid = sessionData.session?.user?.id;
      if (uid) {
        const { data } = await supabase
          .from('orders')
          .select('*')
          .eq('user_id', uid)
          .order('created_at', { ascending: false })
          .limit(15);
        if (active && data) {
          setMyOrders(data as OrderRecord[]);
          if (data.length > 0) {
            selectOrder(data[0] as OrderRecord);
          }
        }
      }
      if (active) setLoading(false);
    }
    init();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!activeOrder?.id) return;
    const channel = supabase
      .channel(`track-order-${activeOrder.id}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${activeOrder.id}` },
        (payload) => {
          const updated = payload.new as OrderRecord;
          setActiveOrder((prev) => (prev ? { ...prev, ...updated } : updated));
          setMyOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeOrder?.id]);

  async function selectOrder(ord: OrderRecord) {
    setActiveOrder(ord);
    setErrorMsg('');
    const { data } = await supabase.from('order_items').select('*').eq('order_id', ord.id);
    setOrderItems((data as OrderItemRecord[]) || []);
  }

  async function lookupByRef(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = orderRefQuery.trim().toUpperCase();
    if (!cleaned) return;
    setErrorMsg('');
    setLoading(true);
    const { data, error } = await supabase
      .from('orders')
      .select('*')
      .ilike('order_ref', cleaned)
      .maybeSingle();
    setLoading(false);
    if (error || !data) {
      setErrorMsg(
        locale === 'ar'
          ? 'لم يتم العثور على طلب بهذا الرقم أو لا تملك صلاحية عرضه.'
          : 'No matching order found or you do not have permission to view it.'
      );
      return;
    }
    selectOrder(data as OrderRecord);
  }

  const currentStepIdx = activeOrder ? getOrderStepIndex(activeOrder.status) : 0;

  return (
    <div className="portal-shell">
      <PortalHeader
        titleAr="تتبع الطلب المباشر"
        titleEn="Live Order Tracking"
        subtitleAr="تحديثات فورية عبر Supabase Realtime"
        subtitleEn="Real-time updates powered by Supabase Realtime"
        activePath="/track"
        onLocaleChange={setLocale}
      />

      <main className="portal-main">
        <form onSubmit={lookupByRef} className="portal-card" style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            type="text"
            className="portal-input"
            style={{ flex: '1 1 240px' }}
            placeholder={locale === 'ar' ? 'أدخل رقم الطلب مثل JL-123456' : 'Enter order ref e.g. JL-123456'}
            value={orderRefQuery}
            onChange={(e) => setOrderRefQuery(e.target.value)}
          />
          <button type="submit" className="portal-btn-primary">
            {locale === 'ar' ? 'تتبع الآن' : 'Track Now'}
          </button>
        </form>

        {errorMsg && (
          <div className="portal-card" style={{ borderColor: '#D90429', color: '#FF8A9B' }}>
            {errorMsg}
          </div>
        )}

        {activeOrder && (
          <section className="portal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <div>
                <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>
                  {locale === 'ar' ? 'طلب رقم' : 'Order'} {activeOrder.order_ref}
                </h2>
                <p style={{ fontSize: '0.84rem', color: '#B4B4BE' }}>
                  {activeOrder.zone_name} — {activeOrder.address_text || (locale === 'ar' ? 'العنوان غير محدد' : 'No address')}
                </p>
              </div>
              <span
                className={`portal-status-pill ${
                  activeOrder.status === 'delivered'
                    ? 'is-done'
                    : activeOrder.status === 'cancelled'
                    ? 'is-cancelled'
                    : ''
                }`}
              >
                {translateOrderStatusLocalized(activeOrder.status, locale)}
              </span>
            </div>

            {activeOrder.status !== 'cancelled' && (
              <div className="portal-timeline" role="list" aria-label="Order Progress">
                {ORDER_STATUS_SEQUENCE.map((step, idx) => (
                  <div
                    key={step}
                    role="listitem"
                    className={`portal-step ${idx <= currentStepIdx ? 'is-reached' : ''}`}
                  >
                    <div style={{ fontWeight: 800, fontSize: '0.8rem', marginBottom: 4 }}>{idx + 1}</div>
                    <div style={{ fontSize: '0.8rem' }}>{translateOrderStatusLocalized(step, locale)}</div>
                  </div>
                ))}
              </div>
            )}

            <div className="portal-kpi-grid" style={{ marginTop: 14 }}>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'المجموع' : 'Subtotal'}</div>
                <div className="portal-kpi-value">{formatCurrencyLocalized(activeOrder.subtotal, locale)}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'رسوم التوصيل' : 'Delivery Fee'}</div>
                <div className="portal-kpi-value">{formatCurrencyLocalized(activeOrder.delivery_fee, locale)}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'الإجمالي النهائي' : 'Final Total'}</div>
                <div className="portal-kpi-value" style={{ color: '#FF6B81' }}>
                  {formatCurrencyLocalized(activeOrder.total, locale)}
                </div>
              </div>
            </div>

            {orderItems.length > 0 && (
              <div style={{ marginTop: 14 }}>
                <h3 style={{ fontSize: '0.95rem', marginBottom: 8 }}>
                  {locale === 'ar' ? 'تفاصيل الأصناف' : 'Order Items'}
                </h3>
                {orderItems.map((it) => (
                  <div
                    key={it.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      padding: '8px 0',
                      borderBottom: '1px solid rgba(255,255,255,0.08)',
                      fontSize: '0.88rem',
                    }}
                  >
                    <span>
                      [{it.store_name}] {it.product_name} {it.variant_label ? `(${it.variant_label})` : ''} × {it.qty}
                    </span>
                    <strong>{formatCurrencyLocalized(it.line_total, locale)}</strong>
                  </div>
                ))}
              </div>
            )}

            <div style={{ marginTop: 16, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="portal-btn-secondary"
                onClick={() =>
                  openWhatsApp(
                    SITE_DEFAULTS.whatsappOrders,
                    `استفسار حول الطلب رقم ${activeOrder.order_ref}`
                  )
                }
              >
                {locale === 'ar' ? 'تواصل مع خدمة العملاء عبر واتساب' : 'Contact Support on WhatsApp'}
              </button>
            </div>
          </section>
        )}

        {!loading && myOrders.length > 0 && (
          <section className="portal-card">
            <h3 style={{ fontSize: '0.98rem', marginBottom: 12 }}>
              {locale === 'ar' ? 'طلباتك الأخيرة' : 'Your Recent Orders'}
            </h3>
            <div style={{ display: 'grid', gap: 8 }}>
              {myOrders.map((ord) => (
                <button
                  key={ord.id}
                  type="button"
                  onClick={() => selectOrder(ord)}
                  className="portal-btn-secondary"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    textAlign: 'start',
                    borderColor: activeOrder?.id === ord.id ? '#D90429' : undefined,
                  }}
                >
                  <span>
                    <strong>{ord.order_ref}</strong> — {ord.zone_name}
                  </span>
                  <span>
                    {translateOrderStatusLocalized(ord.status, locale)} ({formatCurrencyLocalized(ord.total, locale)})
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
