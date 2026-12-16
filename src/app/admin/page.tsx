'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PortalHeader } from '@/components/PortalHeader';
import { canAccessPortal, normalizeRole } from '@/lib/rbac';
import { Locale, formatCurrencyLocalized, t, translateOrderStatusLocalized } from '@/lib/i18n';
import { VERTICAL_TEMPLATES, VerticalType } from '@/lib/marketplace';
import type { FinanceRequestRecord, MarketSection, OrderRecord, Store, UserProfile, Zone } from '@/lib/types';

type AdminTab = 'orders' | 'sections' | 'stores' | 'zones' | 'finance' | 'customers';

export default function AdminDashboardPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<AdminTab>('orders');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [sections, setSections] = useState<(MarketSection & { is_active?: boolean; vertical_type?: string })[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [financeReqs, setFinanceReqs] = useState<FinanceRequestRecord[]>([]);
  const [customers, setCustomers] = useState<UserProfile[]>([]);
  const [zoneEdits, setZoneEdits] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState('');

  // Dynamic Section creation state
  const [newSecName, setNewSecName] = useState('');
  const [newSecIcon, setNewSecIcon] = useState('🛍️');
  const [newSecVertical, setNewSecVertical] = useState<VerticalType>('fashion');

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
      const [ordRes, secRes, stRes, znRes, finRes, custRes] = await Promise.all([
        supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(80),
        supabase.from('market_sections').select('*').order('sort_order'),
        supabase.from('stores').select('*').order('sort_order'),
        supabase.from('zones').select('*').order('sort_order'),
        supabase.from('finance_requests').select('*').order('created_at', { ascending: false }).limit(40),
        supabase.from('profiles').select('*').limit(80),
      ]);
      setOrders((ordRes.data as OrderRecord[]) || []);
      setSections((secRes.data as (MarketSection & { is_active?: boolean; vertical_type?: string })[]) || []);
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

  async function createDynamicSection(e: React.FormEvent) {
    e.preventDefault();
    if (!newSecName.trim()) return;
    const template = VERTICAL_TEMPLATES[newSecVertical];
    const id = `sec_${newSecVertical}_${Date.now().toString().slice(-4)}`;
    const { error } = await supabase.from('market_sections').insert({
      id,
      name: newSecName.trim(),
      icon: newSecIcon.trim() || template.icon,
      sort_order: sections.length + 1,
      is_active: true,
      vertical_type: newSecVertical,
      attribute_schema: template.attributeSchema,
    });
    if (error) {
      // Fallback if migration 004 columns aren't applied yet
      const { error: basicErr } = await supabase.from('market_sections').insert({
        id,
        name: newSecName.trim(),
        icon: newSecIcon.trim() || template.icon,
        sort_order: sections.length + 1,
        is_active: true,
      });
      if (basicErr) {
        setFeedback(basicErr.message);
        return;
      }
    }
    setNewSecName('');
    setFeedback(locale === 'ar' ? 'تمت إضافة القسم الديناميكي الجديد بنجاح' : 'Dynamic marketplace section created');
    loadDashboard();
  }

  async function toggleSectionActive(secId: string, current: boolean) {
    const { error } = await supabase
      .from('market_sections')
      .update({ is_active: !current })
      .eq('id', secId);
    if (!error) {
      setFeedback(locale === 'ar' ? 'تم تحديث حالة القسم' : 'Section visibility updated');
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
        titleAr="لوحة الإدارة المركزية — جيب لي ماركت"
        titleEn="JEEPLEE MARKET — Central Admin"
        subtitleAr="التحكم الديناميكي بالأقسام والمتاجر والطلبات والمناطق والصلاحيات"
        subtitleEn="Dynamic vertical sections, merchants, orders, zones & RBAC"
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
            <p style={{ color: '#52525B', marginBottom: 14 }}>{t(locale, 'unauthorizedDesc')}</p>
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
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات جديدة' : 'Pending'}</div>
                <div className="portal-kpi-value" style={{ color: '#D90429' }}>{pendingCount}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'طلبات جارية' : 'Active'}</div>
                <div className="portal-kpi-value">{activeCount}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'أقسام السوق' : 'Sections'}</div>
                <div className="portal-kpi-value">{sections.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'المتاجر' : 'Merchants'}</div>
                <div className="portal-kpi-value">{stores.length}</div>
              </div>
              <div className="portal-kpi-card">
                <div className="portal-kpi-label">{locale === 'ar' ? 'مبيعات المكتمل' : 'Delivered Sales'}</div>
                <div className="portal-kpi-value" style={{ color: '#15803D' }}>
                  {formatCurrencyLocalized(totalSales, locale)}
                </div>
              </div>
            </section>

            {feedback && (
              <div className="portal-card" style={{ borderColor: '#16A34A', color: '#15803D', fontWeight: 600 }}>
                {feedback}
              </div>
            )}

            <div className="portal-tabs">
              <button type="button" className={`portal-tab ${tab === 'orders' ? 'is-active' : ''}`} onClick={() => setTab('orders')}>
                {locale === 'ar' ? `الطلبات (${orders.length})` : `Orders (${orders.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'sections' ? 'is-active' : ''}`} onClick={() => setTab('sections')}>
                {locale === 'ar' ? `الأقسام الديناميكية (${sections.length})` : `Dynamic Sections (${sections.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'stores' ? 'is-active' : ''}`} onClick={() => setTab('stores')}>
                {locale === 'ar' ? `المتاجر (${stores.length})` : `Stores (${stores.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'zones' ? 'is-active' : ''}`} onClick={() => setTab('zones')}>
                {locale === 'ar' ? `المناطق (${zones.length})` : `Zones (${zones.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'finance' ? 'is-active' : ''}`} onClick={() => setTab('finance')}>
                {locale === 'ar' ? `المالية (${financeReqs.length})` : `Finance (${financeReqs.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'customers' ? 'is-active' : ''}`} onClick={() => setTab('customers')}>
                {locale === 'ar' ? `الحسابات (${customers.length})` : `Users (${customers.length})`}
              </button>
              <button type="button" className="portal-btn-secondary" onClick={loadDashboard}>
                {t(locale, 'refresh')}
              </button>
            </div>

            {tab === 'sections' && (
              <>
                <form
                  onSubmit={createDynamicSection}
                  className="portal-card"
                  style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}
                >
                  <input
                    className="portal-input"
                    placeholder={locale === 'ar' ? 'اسم القسم الجديد (مثلاً: الأزياء)' : 'New section name'}
                    value={newSecName}
                    onChange={(e) => setNewSecName(e.target.value)}
                    required
                  />
                  <input
                    className="portal-input"
                    placeholder={locale === 'ar' ? 'أيقونة (مثلاً: 👕)' : 'Icon'}
                    value={newSecIcon}
                    onChange={(e) => setNewSecIcon(e.target.value)}
                  />
                  <select
                    className="portal-input"
                    value={newSecVertical}
                    onChange={(e) => setNewSecVertical(e.target.value as VerticalType)}
                  >
                    {Object.values(VERTICAL_TEMPLATES).map((tpl) => (
                      <option key={tpl.type} value={tpl.type}>
                        {tpl.icon} {locale === 'ar' ? tpl.nameAr : tpl.nameEn}
                      </option>
                    ))}
                  </select>
                  <button type="submit" className="portal-btn-primary">
                    {locale === 'ar' ? '+ إضافة قسم للسوق' : '+ Add Section'}
                  </button>
                </form>

                {sections.map((sec) => (
                  <div key={sec.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{sec.icon} {sec.name}</strong>
                      <div style={{ fontSize: '0.82rem', color: '#52525B' }}>
                        {locale === 'ar' ? 'نوع النشاط:' : 'Vertical:'} {sec.vertical_type || 'food'} | {locale === 'ar' ? 'الترتيب:' : 'Order:'} {sec.sort_order}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="portal-btn-secondary"
                      onClick={() => toggleSectionActive(sec.id, sec.is_active !== false)}
                    >
                      {sec.is_active !== false
                        ? locale === 'ar' ? 'مفعّل (إخفاء)' : 'Active (Hide)'
                        : locale === 'ar' ? 'مخفي (تفعيل)' : 'Hidden (Enable)'}
                    </button>
                  </div>
                ))}
              </>
            )}

            {tab === 'orders' &&
              orders.map((ord) => (
                <article key={ord.id} className="portal-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{ord.order_ref}</strong> — {ord.zone_name} — {formatCurrencyLocalized(ord.total, locale)}
                      <div style={{ fontSize: '0.82rem', color: '#52525B', marginTop: 4 }}>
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
                    <div style={{ fontSize: '0.82rem', color: '#52525B' }}>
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
                    <div style={{ fontSize: '0.82rem', color: '#52525B' }}>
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
                  <div style={{ fontSize: '0.84rem', color: '#52525B', marginTop: 4 }}>
                    {f.amount_text} | {f.location_text || '-'} | {f.notes || '-'}
                  </div>
                </div>
              ))}

            {tab === 'customers' &&
              customers.map((c) => (
                <div key={c.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{c.full_name || 'مستخدم'}</strong> ({c.phone || '-'})
                    <div style={{ fontSize: '0.82rem', color: '#52525B' }}>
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
