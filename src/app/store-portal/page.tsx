'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { PortalHeader } from '@/components/PortalHeader';
import { canAccessPortal, normalizeRole } from '@/lib/rbac';
import { Locale, formatCurrencyLocalized, t, translateOrderStatusLocalized } from '@/lib/i18n';
import type { OrderRecord, Product, Store, UserProfile } from '@/lib/types';

export default function StorePortalPage() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStoreId, setSelectedStoreId] = useState<string>('');
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [tab, setTab] = useState<'orders' | 'menu'>('orders');
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');

  // Quick product form
  const [newProdName, setNewProdName] = useState('');
  const [newProdCat, setNewProdCat] = useState('الأصناف');
  const [newProdPrice, setNewProdPrice] = useState('');

  async function loadPortal() {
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

    if (userProf && canAccessPortal(userProf.role, 'store')) {
      const role = normalizeRole(userProf.role);
      let storeQuery = supabase.from('stores').select('*').order('sort_order');
      if (role === 'store_manager') {
        storeQuery = storeQuery.eq('owner_user_id', uid);
      }
      const { data: stData } = await storeQuery;
      const list = (stData as Store[]) || [];
      setStores(list);
      const targetId = selectedStoreId || list[0]?.id || '';
      setSelectedStoreId(targetId);

      if (targetId) {
        const [{ data: prodData }, { data: ordData }] = await Promise.all([
          supabase.from('products').select('*').eq('store_id', targetId).order('sort_order'),
          supabase.from('orders').select('*').order('created_at', { ascending: false }).limit(40),
        ]);
        setProducts((prodData as Product[]) || []);
        setOrders((ordData as OrderRecord[]) || []);
      }
    }
    setLoading(false);
  }

  useEffect(() => {
    loadPortal();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStoreId]);

  const currentStore = stores.find((s) => s.id === selectedStoreId) || null;

  async function toggleStoreOpen() {
    if (!currentStore) return;
    const { error } = await supabase
      .from('stores')
      .update({ is_open: !currentStore.is_open })
      .eq('id', currentStore.id);
    if (!error) {
      setFeedback(
        !currentStore.is_open
          ? locale === 'ar' ? 'تم فتح المتجر لاستقبال الطلبات' : 'Store is now OPEN'
          : locale === 'ar' ? 'تم إغلاق المتجر مؤقتاً' : 'Store is now CLOSED'
      );
      loadPortal();
    }
  }

  async function toggleProductAvailability(prod: Product) {
    const { error } = await supabase
      .from('products')
      .update({ is_available: !prod.is_available })
      .eq('id', prod.id);
    if (!error) loadPortal();
  }

  async function addProduct(e: React.FormEvent) {
    e.preventDefault();
    if (!currentStore || !newProdName.trim() || !Number(newProdPrice)) return;
    const { error } = await supabase.from('products').insert({
      store_id: currentStore.id,
      name: newProdName.trim(),
      category_tab: newProdCat.trim() || 'الأصناف',
      description: '',
      price: Number(newProdPrice),
      variants: [],
      is_available: true,
      sort_order: products.length + 1,
    });
    if (error) {
      setFeedback(error.message);
      return;
    }
    setNewProdName('');
    setNewProdPrice('');
    setFeedback(locale === 'ar' ? 'تمت إضافة الصنف بنجاح' : 'Product added');
    loadPortal();
  }

  async function updateOrderStatus(orderId: string, status: 'confirmed' | 'preparing' | 'cancelled') {
    const { error } = await supabase.from('orders').update({ status }).eq('id', orderId);
    if (!error) {
      setFeedback(locale === 'ar' ? 'تم تحديث حالة الطلب' : 'Order updated');
      loadPortal();
    }
  }

  const authorized = profile ? canAccessPortal(profile.role, 'store') : false;

  return (
    <div className="portal-shell">
      <PortalHeader
        titleAr="لوحة أصحاب المتاجر والمطاعم"
        titleEn="Store & Restaurant Portal"
        subtitleAr="إدارة المنتجات والأسعار وحالة المتجر والطلبات الواردة"
        subtitleEn="Manage menu items, prices, store open status & incoming orders"
        roleLabel={profile ? normalizeRole(profile.role) : undefined}
        activePath="/store-portal"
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
            {stores.length > 0 && (
              <div className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <select
                    className="portal-input"
                    style={{ width: 'auto', minWidth: 220 }}
                    value={selectedStoreId}
                    onChange={(e) => setSelectedStoreId(e.target.value)}
                  >
                    {stores.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')})
                      </option>
                    ))}
                  </select>
                </div>
                {currentStore && (
                  <button type="button" className="portal-btn-primary" onClick={toggleStoreOpen}>
                    {currentStore.is_open
                      ? locale === 'ar' ? 'إغلاق المتجر مؤقتاً' : 'Close Store'
                      : locale === 'ar' ? 'فتح المتجر الآن' : 'Open Store'}
                  </button>
                )}
              </div>
            )}

            {feedback && (
              <div className="portal-card" style={{ borderColor: '#22C55E', color: '#86EFAC' }}>
                {feedback}
              </div>
            )}

            <div className="portal-tabs">
              <button type="button" className={`portal-tab ${tab === 'orders' ? 'is-active' : ''}`} onClick={() => setTab('orders')}>
                {locale === 'ar' ? `الطلبات الواردة (${orders.length})` : `Incoming Orders (${orders.length})`}
              </button>
              <button type="button" className={`portal-tab ${tab === 'menu' ? 'is-active' : ''}`} onClick={() => setTab('menu')}>
                {locale === 'ar' ? `قائمة المنتجات (${products.length})` : `Menu Products (${products.length})`}
              </button>
            </div>

            {tab === 'orders' ? (
              orders.length === 0 ? (
                <div className="portal-card">{t(locale, 'noData')}</div>
              ) : (
                orders.map((ord) => (
                  <article key={ord.id} className="portal-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                      <div>
                        <strong>{ord.order_ref}</strong> — {ord.zone_name}
                        <div style={{ fontSize: '0.84rem', color: '#B4B4BE' }}>
                          {ord.customer_name || '-'} | {ord.notes || '-'}
                        </div>
                      </div>
                      <span className="portal-status-pill">
                        {translateOrderStatusLocalized(ord.status, locale)}
                      </span>
                    </div>
                    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                      {ord.status === 'pending' && (
                        <>
                          <button type="button" className="portal-btn-primary" onClick={() => updateOrderStatus(ord.id, 'confirmed')}>
                            {locale === 'ar' ? 'قبول الطلب' : 'Accept'}
                          </button>
                          <button type="button" className="portal-btn-secondary" onClick={() => updateOrderStatus(ord.id, 'cancelled')}>
                            {locale === 'ar' ? 'رفض الطلب' : 'Reject'}
                          </button>
                        </>
                      )}
                      {ord.status === 'confirmed' && (
                        <button type="button" className="portal-btn-primary" onClick={() => updateOrderStatus(ord.id, 'preparing')}>
                          {locale === 'ar' ? 'بدء التجهيز' : 'Start Preparing'}
                        </button>
                      )}
                    </div>
                  </article>
                ))
              )
            ) : (
              <>
                <form onSubmit={addProduct} className="portal-card" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}>
                  <input
                    className="portal-input"
                    placeholder={locale === 'ar' ? 'اسم الصنف الجديد' : 'New product name'}
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    required
                  />
                  <input
                    className="portal-input"
                    placeholder={locale === 'ar' ? 'القسم (مثلاً: وجبات)' : 'Category'}
                    value={newProdCat}
                    onChange={(e) => setNewProdCat(e.target.value)}
                  />
                  <input
                    className="portal-input"
                    type="number"
                    min="0"
                    placeholder={locale === 'ar' ? 'السعر بالريال' : 'Price (YER)'}
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    required
                  />
                  <button type="submit" className="portal-btn-primary">
                    {locale === 'ar' ? '+ إضافة صنف' : '+ Add Product'}
                  </button>
                </form>

                {products.map((p) => (
                  <div key={p.id} className="portal-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{p.name}</strong>
                      <div style={{ fontSize: '0.82rem', color: '#B4B4BE' }}>
                        {p.category_tab} — {formatCurrencyLocalized(p.price, locale)}
                      </div>
                    </div>
                    <button type="button" className="portal-btn-secondary" onClick={() => toggleProductAvailability(p)}>
                      {p.is_available
                        ? locale === 'ar' ? 'متاح (اضغط للإخفاء)' : 'Available (Hide)'
                        : locale === 'ar' ? 'غير متاح (اضغط للتفعيل)' : 'Unavailable (Enable)'}
                    </button>
                  </div>
                ))}
              </>
            )}
          </>
        )}
      </main>
    </div>
  );
}
