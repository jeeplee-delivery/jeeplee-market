'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PortalHeader } from '@/components/PortalHeader';
import { canAccessPortal, normalizeRole } from '@/lib/rbac';
import { Locale, formatCurrencyLocalized, t, translateOrderStatusLocalized } from '@/lib/i18n';
import type { FinanceRequestRecord, OrderRecord, Store, UserProfile, Zone } from '@/lib/types';

type AdminTab = 'orders' | 'stores' | 'zones' | 'finance' | 'customers';

export default function AdminDashboardPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [financeReqs, setFinanceReqs] = useState<FinanceRequestRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [zoneEdits, setZoneEdits] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  async function loadDashboard() {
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

    if (userProf && canAccessPortal(userProf.role, 'admin')) {
      const [ordRes, stRes, znRes, finRes, custRes] = await Promise.all([
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(80),
        supabase.from('stores').select('*').order('sort_order'),
        supabase.from('zones').select('*').order('sort_order'),
        supabase.from('finance_requests').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('profiles').select('*').limit(80),
      ]);
      setOrders((ordRes.data as OrderRecord[]) || []);
      setStores((stRes.data as Store[]) || []);
      setZones((znRes.data as Zone[]) || []);
      setFinanceReqs((finRes.data as FinanceRequestRecord[]) || []);
      setCustomers((custRes.data as UserProfile[]) || []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadDashboard();
  }, []);

  async function changeOrderStatus(orderId: string, status: string) {
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
    if (!error) {
      setFeedback(locale === 'ar' ? 'تم تحديث حالة الطلب بنجاح' : 'Order status updated');
      loadDashboard();
    } else {
      setFeedback(error.message);
    }
  }

  async function saveZoneFee(zoneId: string) {
    const fee = Number(zoneEdits[zoneId]);
    if (!Number.isFinite(fee) || fee < 0) return;
    const { error } = await supabase.from('zones').update({ delivery_fee: fee }).eq('id', zoneId);
    if (!error) {
      setFeedback(locale === 'ar' ? 'تم تحديث تسعيرة المنطقة بنجاح' : 'Zone fee updated');
      loadDashboard();
    }
  }

  const authorized = profile ? canAccessPortal(profile.role, 'admin') : false;

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayOrders = orders.filter((o) => String(o.created_at || '').startsWith(todayIso));
  const pendingCount = orders.filter((o) => o.status === 'pending').length;
  const activeCount = orders.filter((o) => ['confirmed', 'preparing', 'assigned', 'on_the_way'].includes(o.status)).length;
  const deliveredOrders = orders.filter((o) => o.status === 'delivered');
  const totalSales = deliveredOrders.reduce((s, o) => s + Number(o.total || 0), 0);

  return (
    <div className="portal-shell">
      <PortalHeader
        titleAr="لوحة الإدارة المركزية — جيب لي"
        titleEn="Jeep Lee Central Admin Dashboard"
        subtitleAr="التحكم الموحد بالطلبات والمتاجر والمناطق والخدمات المالية والصلاحيات"
        subtitleEn="Unified control for orders, stores, delivery zones, finance & RBAC"
        roleLabel={profile ? normalizeRole(profile.role) : undefined}
        activePath="/admin"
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
            <section className="portal-kpi-grid">
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات اليوم' : 'Today Orders'}</div>
                <div className="portal-kpi-value">{todayOrders.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات جديدة' : 'New Pending'}</div>
                <div className="portal-kpi-value" style={{ color: '#FF6B81' }}>{pendingCount}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات جارية' : 'In Progress'}</div>
                <div className="portal-kpi-value">{activeCount}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'المتاجر المسجلة' : 'Stores'}</div>
                <div className="portal-kpi-value">{stores.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'المستخدمون' : 'Users'}</div>
                <div className="portal-kpi-value">{customers.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'مبيعات الطلبات المكتملة' : 'Delivered Sales'}</div>
                <div className="portal-kpi-value" style={{ color: '#4ADE80' }}>
                  {formatCurrencyLocalized(totalSales, locale)}
                </div>
              </div>
            </section>

            {feedback && (
              <div className="portal-card" style={{ borderColor: '#22C55E', color: '#86EFAC' }}>
                {feedback}
              </div>
            )}

            <div className="portal-tabs">
              <button type="button" className={`portal-tab ${tab === 'orders' ? 'is-active' : ''}`} onClick={() => setTab('orders')}>
                {locale === 'ar' ? `الطلبات (${orders.length})` : `Orders (${orders.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'stores' ? 'is-active' : ''}`} onClick={() => setTab('stores')}>
                {locale === 'ar' ? `المتاجر (${stores.length})` : `Stores (${stores.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'zones' ? 'is-active' : ''}`} onClick={() => setTab('zones')}>
                {locale === 'ar' ? `المناطق والتسعير (${zones.length})` : `Zones & Pricing (${zones.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'finance' ? 'is-active' : ''}`} onClick={() => setTab('finance')}>
                {locale === 'ar' ? `الخدمات المالية (${financeReqs.length})` : `Finance (${financeReqs.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'customers' ? 'is-active' : ''}`} onClick={() => setTab('customers')}>
                {locale === 'ar' ? `الحسابات وبلس+ (${customers.length})` : `Accounts & Plus+ (${customers.length})`}
              </button>
              <button type="button" className="portal-btn-secondary" onClick={loadDashboard}>
                {t(locale, 'refresh')}
              </button>
            </div>

            {tab === 'orders' &&
              orders.map((ord) => (
                <article key={ord.id} className="portal-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{ord.order_ref}</strong> — {ord.zone_name} — {formatCurrencyLocalized(ord.total, locale)}
                      <div style={{ fontSize: '0.82rem', color: '#B4B4BE', marginTop: 4 }}>
                        {ord.customer_name || '-'} ({ord.customer_phone || '-'}) | {ord.address_text || '-'}
                      </div>
                    </div>
                    <select
                      className="portal-input"
                      style={{ width: 'auto' }}
                      value={ord.status}
                      onChange={(e) => changeOrderStatus(ord.id, e.target.value)}
                    >
                      <option value="pending">{translateOrderStatusLocalized('pending', locale)}</option>
                      <option value="confirmed">{translateOrderStatusLocalized('confirmed', locale)}</option>
                      <option value="preparing">{translateOrderStatusLocalized('preparing', locale)}</option>
                      <option value="assigned">{translateOrderStatusLocalized('assigned', locale)}</option>
                      <option value="on_the_way">{translateOrderStatusLocalized('on_the_way', locale)}</option>
                      <option value="delivered">{translateOrderStatusLocalized('delivered', locale)}</option>
                      <option value="cancelled">{translateOrderStatusLocalized('cancelled', locale)}</option>
                    </select>
                  </div>
                </article>
              ))}

            {tab === 'stores' &&
              stores.map((s) => (
                <div key={s.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{s.name}</strong>
                    <div style={{ fontSize: '0.82rem', color: '#B4B4BE' }}>
                      {s.category_label} — {s.delivery_time}
                    </div>
                  </div>
                  <span className={`portal-status-pill ${s.is_open ? 'is-done' : 'is-cancelled'}`}>
                    {s.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                  </span>
                </div>
              ))}

            {tab === 'zones' &&
              zones.map((z) => (
                <div key={z.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{z.name}</strong>
                    <div style={{ fontSize: '0.82rem', color: '#B4B4BE' }}>
                      {locale === 'ar' ? 'السعر الحالي:' : 'Current fee:'} {formatCurrencyLocalized(z.delivery_fee, locale)}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                    <input
                      type="number"
                      className="portal-input"
                      style={{ width: 130 }}
                      placeholder={String(z.delivery_fee)}
                      value={zoneEdits[z.id] ?? ''}
                      onChange={(e) => setZoneEdits((p) => ({ ...p, [z.id]: e.target.value }))}
                    />
                    <button type="button" className="portal-btn-primary" onClick={() => saveZoneFee(z.id)}>
                      {t(locale, 'save')}
                    </button>
                  </div>
                </div>
              ))}

            {tab === 'finance' &&
              financeReqs.map((f) => (
                <div key={f.id} className="portal-card">
                  <strong>{f.service_type}</strong> — {f.customer_name} ({f.customer_phone || '-'})
                  <div style={{ fontSize: '0.84rem', color: '#B4B4BE', marginTop: 4 }}>
                    {f.amount_text} | {f.location_text || '-'} | {f.notes || '-'}
                  </div>
                </div>
              ))}

            {tab === 'customers' &&
              customers.map((c) => (
                <div key={c.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{c.full_name || 'مستخدم'}</strong> ({c.phone || '-'})
                    <div style={{ fontSize: '0.82rem', color: '#B4B4BE' }}>
                      {locale === 'ar' ? 'الدور:' : 'Role:'} {normalizeRole(c.role)} |{' '}
                      {c.plus_code ? `Plus+: ${c.plus_code} (${formatCurrencyLocalized(c.plus_balance, locale)})` : 'Standard'}
                    </div>
                  </div>
                </div>
              ))}
          </>
        )}
      </main>
    </div>
  );
}
