'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PortalHeader } from '@/components/PortalHeader';
import { canAccessPortal, normalizeRole } from '@/lib/rbac';
import { Locale, formatCurrencyLocalized, t, translateOrderStatusLocalized } from '@/lib/i18n';
import { openWhatsApp } from '@/lib/formatters';
import type { OrderRecord, UserProfile } from '@/lib/types';

export default function CourierPortalPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [tab, setTab] = useState<'available' | 'active' | 'completed'>('active');
  const [proofNotes, setProofNotes] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  async function loadData() {
    setLoading(true);
    const { data: sessionData } = await supabase.auth.getSession();
    const uid = sessionData.session?.user?.id;
    if (!uid) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data: prof } = await supabase.from('profiles').select('*').eq('id', uid).maybeSingle();
    const userProf = (prof as UserProfile | null) || null;
    setProfile(userProf);

    if (userProf && canAccessPortal(userProf.role, 'courier')) {
      const { data: ordData } = await supabase
        .from('orders')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(60);
      setOrders((ordData as OrderRecord[]) || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadData();
  }, []);

  async function updateStatus(order: OrderRecord, nextStatus: 'assigned' | 'on_the_way' | 'delivered') {
    if (!profile) return;
    setFeedback('');
    const proof = proofNotes[order.id]?.trim() || null;

    const { error: rpcErr } = await supabase.rpc('transition_order_status_secure', {
      p_order_id: order.id,
      p_new_status: nextStatus,
      p_note: proof,
      p_courier_id: nextStatus === 'assigned' ? profile.id : order.courier_id ?? profile.id,
    });

    if (rpcErr) {
      // Fallback for databases where migration 002 RPC is not applied yet
      const patch: Record<string, unknown> = { status: nextStatus };
      if (nextStatus === 'assigned') patch.courier_id = profile.id;
      if (proof) patch.delivery_proof = proof;
      const { error: updErr } = await supabase.from('orders').update(patch).eq('id', order.id);
      if (updErr) {
        setFeedback(locale === 'ar' ? `تعذر تحديث الطلب: ${updErr.message}` : `Failed: ${updErr.message}`);
        return;
      }
    }

    setFeedback(
      locale === 'ar'
        ? `تم تحديث الطلب ${order.order_ref} إلى: ${translateOrderStatusLocalized(nextStatus, 'ar')}`
        : `Order ${order.order_ref} updated to ${translateOrderStatusLocalized(nextStatus, 'en')}`
    );
    loadData();
  }

  const authorized = profile ? canAccessPortal(profile.role, 'courier') : false;

  const availableOrders = orders.filter(
    (o) => ['confirmed', 'preparing'].includes(o.status) && !o.courier_id
  );
  const activeOrders = orders.filter(
    (o) => ['assigned', 'on_the_way'].includes(o.status) && (!o.courier_id || o.courier_id === profile?.id || normalizeRole(profile?.role) !== 'courier')
  );
  const completedOrders = orders.filter(
    (o) => o.status === 'delivered' && (!o.courier_id || o.courier_id === profile?.id || normalizeRole(profile?.role) !== 'courier')
  );

  const visibleList =
    tab === 'available' ? availableOrders : tab === 'active' ? activeOrders : completedOrders;

  return (
    <div className="portal-shell">
      <PortalHeader
        titleAr="بوابة مندوبي جيب لي"
        titleEn="Jeep Lee Courier Portal"
        subtitleAr="إدارة مهام التوصيل وتحديث الحالات وإثبات التسليم"
        subtitleEn="Manage delivery tasks, live status updates & proof of delivery"
        roleLabel={profile ? normalizeRole(profile.role) : undefined}
        activePath="/courier"
        onLocaleChange={setLocale}
      />

      <main className="portal-main">
        {loading ? (
          <div className="portal-card">{t(locale, 'loading')}</div>
        ) : !profile || !authorized ? (
          <div className="portal-card">
            <h2 style={{ marginBottom: 8 }}>{t(locale, 'unauthorizedTitle')}</h2>
            <p style={{ color: '#B4B4BE', marginBottom: 14 }}>{t(locale, 'unauthorizedDesc')}</p>
            <Link href="/" className="portal-btn-primary" style={{ textDecoration: 'none', display: 'inline-block' }}>
              {t(locale, 'backToStorefront')}
            </Link>
          </div>
        ) : (
          <>
            <div className="portal-kpi-grid">
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات متاحة' : 'Available'}</div>
                <div className="portal-kpi-value">{availableOrders.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'مهام جارية' : 'Active'}</div>
                <div className="portal-kpi-value" style={{ color: '#FF6B81' }}>{activeOrders.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات مكتملة' : 'Completed'}</div>
                <div className="portal-kpi-value" style={{ color: '#4ADE80' }}>{completedOrders.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'إجمالي رسوم التوصيل المكتملة' : 'Delivered Fees'}</div>
                <div className="portal-kpi-value">
                  {formatCurrencyLocalized(
                    completedOrders.reduce((s, o) => s + Number(o.delivery_fee || 0), 0),
                    locale
                  )}
                </div>
              </div>
            </div>

            {feedback && (
              <div className="portal-card" style={{ borderColor: '#22C55E', color: '#86EFAC' }}>
                {feedback}
              </div>
            )}

            <div className="portal-tabs">
              <button type="button" className={`portal-tab ${tab === 'available' ? 'is-active' : ''}`} onClick={() => setTab('available')}>
                {locale === 'ar' ? `المتاحة (${availableOrders.length})` : `Available (${availableOrders.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'active' ? 'is-active' : ''}`} onClick={() => setTab('active')}>
                {locale === 'ar' ? `الجارية (${activeOrders.length})` : `Active (${activeOrders.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'completed' ? 'is-active' : ''}`} onClick={() => setTab('completed')}>
                {locale === 'ar' ? `المكتملة (${completedOrders.length})` : `Completed (${completedOrders.length})`}
              </button>
              <button type="button" className="portal-btn-secondary" onClick={loadData}>
                {t(locale, 'refresh')}
              </button>
            </div>

            {visibleList.length === 0 ? (
              <div className="portal-card">{t(locale, 'noData')}</div>
            ) : (
              visibleList.map((ord) => (
                <article key={ord.id} className="portal-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{ord.order_ref}</strong> — {ord.zone_name}
                      <div style={{ fontSize: '0.84rem', color: '#B4B4BE', marginTop: 4 }}>
                        {ord.customer_name || '-'} | {ord.address_text || '-'}
                      </div>
                      {ord.notes && (
                        <div style={{ fontSize: '0.8rem', color: '#E4E4EA', marginTop: 4 }}>
                          {locale === 'ar' ? 'ملاحظات:' : 'Notes:'} {ord.notes}
                        </div>
                      )}
                    </div>
                    <div style={{ textAlign: 'end' }}>
                      <span className={`portal-status-pill ${ord.status === 'delivered' ? 'is-done' : ''}`}>
                        {translateOrderStatusLocalized(ord.status, locale)}
                      </span>
                      <div style={{ fontWeight: 800, marginTop: 6 }}>
                        {formatCurrencyLocalized(ord.total, locale)}
                      </div>
                    </div>
                  </div>

                  {tab === 'active' && (
                    <div style={{ marginTop: 10 }}>
                      <input
                        type="text"
                        className="portal-input"
                        placeholder={locale === 'ar' ? 'ملاحظة أو كود إثبات التسليم (اختياري)' : 'Proof of delivery note (optional)'}
                        value={proofNotes[ord.id] || ''}
                        onChange={(e) => setProofNotes((p) => ({ ...p, [ord.id]: e.target.value }))}
                      />
                    </div>
                  )}

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                    {tab === 'available' && (
                      <button type="button" className="portal-btn-primary" onClick={() => updateStatus(ord, 'assigned')}>
                        {locale === 'ar' ? 'قبول واستلام المهمة' : 'Accept Delivery'}
                      </button>
                    )}
                    {ord.status === 'assigned' && (
                      <button type="button" className="portal-btn-primary" onClick={() => updateStatus(ord, 'on_the_way')}>
                        {locale === 'ar' ? 'بدء التوصيل (في الطريق)' : 'Start Delivery (On The Way)'}
                      </button>
                    )}
                    {ord.status === 'on_the_way' && (
                      <button type="button" className="portal-btn-primary" onClick={() => updateStatus(ord, 'delivered')}>
                        {locale === 'ar' ? 'تأكيد التسليم' : 'Mark Delivered'}
                      </button>
                    )}
                    {ord.customer_phone && (
                      <button
                        type="button"
                        className="portal-btn-secondary"
                        onClick={() => openWhatsApp(ord.customer_phone || '', `مرحباً، أنا مندوب جيب لي بخصوص الطلب ${ord.order_ref}`)}
                      >
                        {locale === 'ar' ? 'تواصل مع العميل' : 'Contact Customer'}
                      </button>
                    )}
                    {ord.lat != null && ord.lng != null && (
                      <a
                        href={`https://maps.google.com/?q=${ord.lat},${ord.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="portal-btn-secondary"
                        style={{ textDecoration: 'none' }}
                      >
                        {locale === 'ar' ? 'موقع العميل على الخريطة' : 'Open Map'}
                      </a>
                    )}
                  </div>
                </article>
              ))
            )}
          </>
        )}
      </main>
    </div>
  );
}
