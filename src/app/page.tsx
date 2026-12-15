'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { supabase } from '@/lib/supabase';

type Section = { id: string; name: string; icon: string };
type Zone = { id: string; name: string; delivery_fee: number };
type Store = {
  id: string;
  section_id: string;
  name: string;
  category_label: string;
  delivery_time: string;
  description: string;
  logo_url: string | null;
};
type Product = {
  id: string;
  store_id: string;
  name: string;
  category_tab: string;
  price: number;
  variants: string[];
  image_url: string | null;
};
type CartItem = {
  key: string;
  store_id: string;
  store_name: string;
  product_id: string;
  name: string;
  variant_label: string;
  price: number;
  qty: number;
};

export default function JeepLeeMarketHome() {
  const [tab, setTab] = useState<'market' | 'special' | 'finance' | 'account'>('market');
  const [sections, setSections] = useState<Section[]>([]);
  const [activeSection, setActiveSection] = useState<string>('restaurants');
  const [zones, setZones] = useState<Zone[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [selectedStore, setSelectedStore] = useState<Store | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [search, setSearch] = useState('');

  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [zoneId, setZoneId] = useState('z1');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [addressText, setAddressText] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'deposit' | 'plus'>('cash');
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Auth / Profile state
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  useEffect(() => {
    (async () => {
      const [{ data: sec }, { data: zn }, { data: st }, { data: authData }] = await Promise.all([
        supabase.from('market_sections').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('zones').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('stores').select('*').eq('is_open', true).order('sort_order'),
        supabase.auth.getUser(),
      ]);
      if (sec) setSections(sec.filter((s: Section) => !['finance', 'special'].includes(s.id)));
      if (zn) setZones(zn);
      if (st) setStores(st);
      if (authData?.user) {
        setUser(authData.user);
        const { data: prof } = await supabase.from('profiles').select('*').eq('id', authData.user.id).single();
        if (prof) {
          setProfile(prof);
          setCustomerName(prof.full_name || '');
          setCustomerPhone(prof.phone || '');
        }
      }
    })();
  }, []);

  async function openStore(store: Store) {
    setSelectedStore(store);
    setLoadingProducts(true);
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('store_id', store.id)
      .eq('is_available', true)
      .order('sort_order')
      .limit(200);
    setProducts(data || []);
    setLoadingProducts(false);
  }

  function addToCart(p: Product, variant = '') {
    if (!selectedStore) return;
    const key = `${p.id}__${variant}`;
    const displayName = variant ? `${p.name} — ${variant}` : p.name;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      return [
        ...prev,
        {
          key,
          store_id: selectedStore.id,
          store_name: selectedStore.name,
          product_id: p.id,
          name: displayName,
          variant_label: variant,
          price: Number(p.price),
          qty: 1,
        },
      ];
    });
  }

  const filteredStores = useMemo(() => {
    const q = search.trim().toLowerCase();
    return stores.filter((s) => {
      const matchSec = activeSection === 'all' || s.section_id === activeSection;
      const matchQ = !q || s.name.toLowerCase().includes(q) || s.category_label.toLowerCase().includes(q);
      return matchSec && matchQ;
    });
  }, [stores, activeSection, search]);

  const subtotal = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const selectedZone = zones.find((z) => z.id === zoneId) || zones[0];
  const deliveryFee = selectedZone ? Number(selectedZone.delivery_fee) : 0;
  const total = subtotal + deliveryFee;

  async function handleCheckout() {
    if (!cart.length || !customerName.trim() || !customerPhone.trim()) {
      alert('أكمل الاسم ورقم الجوال وتأكد من وجود أصناف في السلة.');
      return;
    }
    setSubmittingOrder(true);
    const orderRef = 'JL' + Math.floor(10000 + Math.random() * 90000);
    const { data: orderRow, error } = await supabase
      .from('orders')
      .insert({
        order_ref: orderRef,
        user_id: user?.id || null,
        zone_id: selectedZone?.id || null,
        zone_name: selectedZone?.name || '',
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        address_text: addressText.trim(),
        payment_method: paymentMethod,
        subtotal,
        delivery_fee: deliveryFee,
        total,
      })
      .select('id')
      .single();

    if (error || !orderRow) {
      setSubmittingOrder(false);
      alert('تعذر حفظ الطلب في قاعدة البيانات.');
      return;
    }

    await supabase.from('order_items').insert(
      cart.map((c) => ({
        order_id: orderRow.id,
        store_id: c.store_id,
        store_name: c.store_name,
        product_id: c.product_id,
        product_name: c.name,
        variant_label: c.variant_label,
        unit_price: c.price,
        qty: c.qty,
        line_total: c.price * c.qty,
      }))
    );

    setSubmittingOrder(false);
    setCart([]);
    setCartOpen(false);
    alert(`تم تسجيل طلبك بنجاح برقم #${orderRef}`);
  }

  async function handleSignUp() {
    setAuthMsg('جاري إنشاء الحساب...');
    const { data, error } = await supabase.auth.signUp({
      email: authEmail.trim(),
      password: authPassword,
      options: { data: { full_name: authName.trim(), phone: authPhone.trim() } },
    });
    if (error) return setAuthMsg(error.message);
    setUser(data.user);
    setAuthMsg('تم إنشاء الحساب بنجاح!');
  }

  async function handleSignIn() {
    setAuthMsg('جاري تسجيل الدخول...');
    const { data, error } = await supabase.auth.signInWithPassword({
      email: authEmail.trim(),
      password: authPassword,
    });
    if (error) return setAuthMsg(error.message);
    setUser(data.user);
    setAuthMsg('مرحباً بك في جيب لي!');
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '12px 14px' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <strong style={{ fontSize: 16 }}>شركة جيب لي للتوصيل</strong>
          <div style={{ fontSize: 11, color: 'var(--muted)' }}>سوق جيب لي المتكامل</div>
        </div>
        {profile?.plus_balance > 0 && (
          <span style={{ background: 'rgba(251,191,36,0.18)', color: '#fde68a', border: '1px solid rgba(251,191,36,0.5)', borderRadius: 999, padding: '4px 10px', fontSize: 11, fontWeight: 800 }}>
            👑 بلس: {Number(profile.plus_balance).toLocaleString()} ر.ي
          </span>
        )}
      </header>

      {tab === 'market' && (
        <div>
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="ابحث عن مطعم، بقالة، صيدلية..."
            style={{ width: '100%', padding: 12, borderRadius: 12, background: 'var(--surface)', border: '1px solid var(--border)', color: '#fff', marginBottom: 12 }}
          />
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto', paddingBottom: 10 }}>
            <button onClick={() => setActiveSection('all')} style={{ padding: '7px 14px', borderRadius: 999, border: '1px solid var(--border)', background: activeSection === 'all' ? 'var(--red)' : 'var(--surface)', color: '#fff', whiteSpace: 'nowrap' }}>الكل</button>
            {sections.map((s) => (
              <button key={s.id} onClick={() => setActiveSection(s.id)} style={{ padding: '7px 14px', borderRadius: 999, border: '1px solid var(--border)', background: activeSection === s.id ? 'var(--red)' : 'var(--surface)', color: '#fff', whiteSpace: 'nowrap' }}>
                {s.icon} {s.name}
              </button>
            ))}
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
            {filteredStores.map((s) => (
              <div key={s.id} onClick={() => openStore(s)} style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 14, cursor: 'pointer' }}>
                <strong style={{ display: 'block', fontSize: 14, marginBottom: 4 }}>{s.name}</strong>
                <span style={{ fontSize: 11, color: 'var(--muted)' }}>{s.category_label}</span>
                <div style={{ fontSize: 11, color: '#86efac', marginTop: 6 }}>⏱ {s.delivery_time}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'special' && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>📦 طلب خاص</h2>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>سيتم ربط نموذج الطلب الخاص مباشرة بجدول الطلبات وإشعارات المندوبين.</p>
        </div>
      )}

      {tab === 'finance' && (
        <div style={{ background: 'var(--surface)', border: '1px solid rgba(245,158,11,0.35)', borderRadius: 16, padding: 16 }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>💸 الخدمات المالية</h2>
          <p style={{ fontSize: 12, color: 'var(--muted)' }}>طلبات الحوالات والإيداعات تُحفظ في جدول finance_requests وتُرسل للإدارة العامة.</p>
        </div>
      )}

      {tab === 'account' && (
        <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 16, padding: 16 }}>
          <h2 style={{ fontSize: 16, marginBottom: 10 }}>👤 حسابي وباقة بلس</h2>
          {user ? (
            <div>
              <p style={{ marginBottom: 8 }}>مرحباً: <strong>{profile?.full_name || user.email}</strong></p>
              <button onClick={async () => { await supabase.auth.signOut(); setUser(null); setProfile(null); }} style={{ padding: '10px 14px', borderRadius: 10, border: 'none', background: 'var(--red)', color: '#fff' }}>تسجيل الخروج</button>
            </div>
          ) : (
            <div style={{ display: 'grid', gap: 8 }}>
              <input value={authName} onChange={(e) => setAuthName(e.target.value)} placeholder="الاسم الكامل (للتسجيل الجديد)" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <input value={authPhone} onChange={(e) => setAuthPhone(e.target.value)} placeholder="رقم الجوال" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <input value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} placeholder="البريد الإلكتروني" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <input type="password" value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} placeholder="كلمة المرور" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={handleSignIn} style={{ flex: 1, padding: 11, borderRadius: 10, border: 'none', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>دخول</button>
                <button onClick={handleSignUp} style={{ flex: 1, padding: 11, borderRadius: 10, border: '1px solid var(--border)', background: 'transparent', color: '#fff', fontWeight: 800 }}>حساب جديد</button>
              </div>
              {authMsg && <div style={{ fontSize: 12, color: '#fde68a' }}>{authMsg}</div>}
            </div>
          )}
        </div>
      )}

      {selectedStore && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 220, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', padding: 10 }} onClick={() => setSelectedStore(null)}>
          <div style={{ background: '#141620', borderRadius: 20, width: '100%', maxWidth: 520, maxHeight: '85dvh', overflowY: 'auto', padding: 16 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 12 }}>
              <strong>{selectedStore.name}</strong>
              <button onClick={() => setSelectedStore(null)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 18 }}>✕</button>
            </div>
            {loadingProducts ? <p>جاري التحميل...</p> : products.map((p) => (
              <div key={p.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{p.name}</div>
                  <div style={{ fontSize: 12, color: '#fbbf24' }}>{Number(p.price).toLocaleString()} ريال</div>
                </div>
                <button onClick={() => addToCart(p)} style={{ padding: '6px 12px', borderRadius: 10, border: 'none', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>+ أضف</button>
              </div>
            ))}
          </div>
        </div>
      )}

      {cartOpen && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)', zIndex: 230, display: 'flex', justifyContent: 'center', alignItems: 'flex-end', padding: 10 }} onClick={() => setCartOpen(false)}>
          <div style={{ background: '#141620', borderRadius: 20, width: '100%', maxWidth: 520, maxHeight: '88dvh', overflowY: 'auto', padding: 16 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 10 }}>
              <strong>🛒 السلة ({cart.reduce((s, i) => s + i.qty, 0)})</strong>
              <button onClick={() => setCartOpen(false)} style={{ background: 'none', border: 'none', color: '#fff', fontSize: 18 }}>✕</button>
            </div>
            {cart.map((c) => (
              <div key={c.key} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', fontSize: 13 }}>
                <span>{c.name} × {c.qty}</span>
                <strong>{(c.price * c.qty).toLocaleString()} ريال</strong>
              </div>
            ))}
            <hr style={{ borderColor: 'var(--border)', margin: '10px 0' }} />
            <div style={{ display: 'grid', gap: 8 }}>
              <input value={customerName} onChange={(e) => setCustomerName(e.target.value)} placeholder="الاسم" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} placeholder="رقم الجوال" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <select value={zoneId} onChange={(e) => setZoneId(e.target.value)} style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }}>
                {zones.map((z) => <option key={z.id} value={z.id}>{z.name} ({z.delivery_fee} ر.ي)</option>)}
              </select>
              <input value={addressText} onChange={(e) => setAddressText(e.target.value)} placeholder="تفاصيل العنوان" style={{ padding: 10, borderRadius: 10, background: '#0c0d12', border: '1px solid var(--border)', color: '#fff' }} />
              <div style={{ fontSize: 14, fontWeight: 800 }}>الإجمالي: {total.toLocaleString()} ريال</div>
              <button disabled={submittingOrder} onClick={handleCheckout} style={{ padding: 12, borderRadius: 12, border: 'none', background: 'var(--red)', color: '#fff', fontWeight: 800 }}>
                {submittingOrder ? 'جاري الإرسال...' : 'تأكيد الطلب في قاعدة البيانات'}
              </button>
            </div>
          </div>
        </div>
      )}

      <nav style={{ position: 'fixed', bottom: 0, left: 0, right: 0, height: 68, background: '#0d0e14', borderTop: '1px solid var(--border)', display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', alignItems: 'center', zIndex: 160 }}>
        <button onClick={() => setTab('market')} style={{ background: 'none', border: 'none', color: tab === 'market' ? 'var(--red)' : 'var(--muted)', fontSize: 11, fontWeight: 700 }}>🍽️ السوق</button>
        <button onClick={() => setTab('special')} style={{ background: 'none', border: 'none', color: tab === 'special' ? 'var(--red)' : 'var(--muted)', fontSize: 11, fontWeight: 700 }}>📦 طلب خاص</button>
        <button onClick={() => setCartOpen(true)} style={{ width: 54, height: 54, borderRadius: '50%', margin: '-18px auto 0', background: 'var(--red)', border: '3px solid #0d0e14', color: '#fff', fontWeight: 900 }}>
          🛒 {cart.reduce((s, i) => s + i.qty, 0)}
        </button>
        <button onClick={() => setTab('finance')} style={{ background: 'none', border: 'none', color: tab === 'finance' ? 'var(--gold)' : 'var(--muted)', fontSize: 11, fontWeight: 700 }}>🏦 مالية</button>
        <button onClick={() => setTab('account')} style={{ background: 'none', border: 'none', color: tab === 'account' ? 'var(--gold)' : 'var(--muted)', fontSize: 11, fontWeight: 700 }}>👤 حسابي</button>
      </nav>
    </div>
  );
}
