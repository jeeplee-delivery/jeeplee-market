'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import {
  AdBannerItem,
  DEFAULT_AD_BANNERS,
  SITE_DEFAULTS,
  resolveBannerImage,
  resolveStoreLogo,
} from '@/lib/defaults';
import {
  CartItem,
  MarketSection,
  OrderRecord,
  Product,
  ProductVariant,
  SavedAddress,
  Store,
  ToastItem,
  UserProfile,
  Zone,
} from '@/lib/types';
import { formatNumber, openWhatsApp, translateAuthError } from '@/lib/formatters';
import { isValidEmail, validatePassword } from '@/lib/validation';
import { searchStores } from '@/lib/search';
import { buildCartItemKey, canAddToCart, calculateCartTotals } from '@/lib/cart';
import { canAccessPortal } from '@/lib/rbac';
import {
  Locale,
  formatCurrencyLocalized,
  getDirection,
  t,
  translateOrderStatusLocalized,
} from '@/lib/i18n';
import { ServicesView } from '@/components/ServicesView';

type ActiveView = 'home' | 'services' | 'cart' | 'orders' | 'account';
type StoreFilter = 'all' | 'open' | 'favorites';

export default function JeepLeeMarketEditorialApp() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [activeView, setActiveView] = useState<ActiveView>('home');

  // Live catalog from Supabase
  const [sections, setSections] = useState<MarketSection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [banners, setBanners] = useState<AdBannerItem[]>(DEFAULT_AD_BANNERS);
  const [spotlightIdx, setSpotlightIdx] = useState(0);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Discovery state
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [favorites, setFavorites] = useState<string[]>([]);

  // Store & Product Atelier sheets
  const [activeStore, setActiveStore] = useState<Store | null>(null);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [menuCategory, setMenuCategory] = useState('الكل');
  const [inStoreSearch, setInStoreSearch] = useState('');
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = useState(0);
  const [productQty, setProductQty] = useState(1);
  const [productNote, setProductNote] = useState('');

  // Cart & Checkout
  const [cart, setCart] = useState<CartItem[]>([]);
  const [checkoutName, setCheckoutName] = useState('');
  const [checkoutPhone, setCheckoutPhone] = useState('');
  const [checkoutAddress, setCheckoutAddress] = useState('');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [checkoutPayment, setCheckoutPayment] = useState<'cash' | 'deposit' | 'plus'>('cash');
  const [checkoutGps, setCheckoutGps] = useState<{ lat: number; lng: number } | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Auth, Profile, Addresses, Orders & Plus+
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [newAddrLabel, setNewAddrLabel] = useState('المنزل');
  const [newAddrText, setNewAddrText] = useState('');

  const [plusCodeInput, setPlusCodeInput] = useState('');
  const [plusMember, setPlusMember] = useState<{
    name: string;
    code: string;
    balance: number;
    expiresAt: string;
  } | null>(null);
  const [plusChecking, setPlusChecking] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function showToast(text: string) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => setToasts((prev) => prev.filter((item) => item.id !== id)), 3200);
  }

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem('jeeplee_locale') as Locale | null;
      if (savedLocale === 'ar' || savedLocale === 'en') {
        setLocale(savedLocale);
        document.documentElement.lang = savedLocale;
        document.documentElement.dir = getDirection(savedLocale);
      }
      const savedCart = localStorage.getItem('jeeplee_cart_v15');
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedFavs = localStorage.getItem('jeeplee_favs_v15');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
      const savedPlus = localStorage.getItem('jeeplee_plus_member_v2');
      if (savedPlus) setPlusMember(JSON.parse(savedPlus));
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem('jeeplee_cart_v15', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setSpotlightIdx((idx) => (idx + 1) % banners.length);
    }, 5500);
    return () => clearInterval(timer);
  }, [banners.length]);

  function toggleLocale() {
    const next: Locale = locale === 'ar' ? 'en' : 'ar';
    setLocale(next);
    document.documentElement.lang = next;
    document.documentElement.dir = getDirection(next);
    try {
      localStorage.setItem('jeeplee_locale', next);
    } catch {
      // ignore
    }
  }

  useEffect(() => {
    let active = true;
    async function loadCatalog() {
      setLoadingCatalog(true);
      const [secRes, znRes, stRes, adRes] = await Promise.all([
        supabase.from('market_sections').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('zones').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('stores').select('*').order('sort_order'),
        supabase.from('ad_banners').select('*').eq('is_active', true).order('sort_order'),
      ]);
      if (!active) return;
      if (secRes.data) setSections(secRes.data as MarketSection[]);
      if (znRes.data && znRes.data.length > 0) {
        const list = znRes.data as Zone[];
        setZones(list);
        setSelectedZoneId((prev) => prev || list[0].id);
      }
      if (stRes.data) setStores(stRes.data as Store[]);
      if (adRes.data && adRes.data.length > 0) setBanners(adRes.data as AdBannerItem[]);
      setLoadingCatalog(false);
    }
    loadCatalog();
    return () => {
      active = false;
    };
  }, []);

  async function loadUserData(uid: string) {
    const [profRes, addrRes, ordRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('addresses').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      supabase
        .from('orders')
        .select('id,order_ref,zone_name,subtotal,delivery_fee,total,status,payment_method,address_text,notes,created_at')
        .eq('user_id', uid)
        .order('created_at', { ascending: false })
        .limit(30),
    ]);

    if (profRes.data) {
      const p = profRes.data as UserProfile;
      setProfile(p);
      setCheckoutName((prev) => prev || p.full_name || '');
      setCheckoutPhone((prev) => prev || p.phone || '');
      if (p.default_zone_id) setSelectedZoneId(p.default_zone_id);
      if (p.plus_code) {
        setPlusMember({
          name: p.full_name || 'مشترك بلس',
          code: p.plus_code,
          balance: Number(p.plus_balance || 0),
          expiresAt: p.plus_expires_at || '-',
        });
      }
    }
    if (addrRes.data) setAddresses(addrRes.data as SavedAddress[]);
    if (ordRes.data) setOrders(ordRes.data as OrderRecord[]);
  }

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || null);
        loadUserData(user.id);
      }
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user;
      if (user) {
        setUserId(user.id);
        setUserEmail(user.email || null);
        loadUserData(user.id);
      } else {
        setUserId(null);
        setUserEmail(null);
        setProfile(null);
        setAddresses([]);
        setOrders([]);
      }
    });
    return () => sub.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`ed-orders-${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `user_id=eq.${userId}` },
        (payload) => {
          const updated = payload.new as OrderRecord;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
          showToast(
            `${locale === 'ar' ? 'تحديث الطلب' : 'Order update'} ${updated.order_ref}: ${translateOrderStatusLocalized(updated.status, locale)}`
          );
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, locale]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (variantProduct) setVariantProduct(null);
      else if (activeStore) setActiveStore(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variantProduct, activeStore]);

  const filteredStores = useMemo(() => {
    let list = searchStores(stores, searchQuery, selectedSection);
    if (storeFilter === 'open') list = list.filter((s) => s.is_open);
    if (storeFilter === 'favorites') list = list.filter((s) => favorites.includes(s.id));
    return list;
  }, [stores, searchQuery, selectedSection, storeFilter, favorites]);

  const leadStore = filteredStores[0] || null;
  const secondaryStores = filteredStores.slice(1);
  const openStoresCount = useMemo(() => stores.filter((s) => s.is_open).length, [stores]);

  const selectedZone = useMemo(
    () => zones.find((z) => z.id === selectedZoneId) || zones[0] || null,
    [zones, selectedZoneId]
  );
  const deliveryFee = selectedZone ? Number(selectedZone.delivery_fee || 0) : 0;

  const cartTotals = useMemo(
    () =>
      calculateCartTotals({
        items: cart,
        deliveryFee,
        plusBalance: plusMember?.balance || 0,
        usePlusBalance: checkoutPayment === 'plus',
      }),
    [cart, deliveryFee, plusMember, checkoutPayment]
  );
  const totalCartQty = useMemo(() => cart.reduce((sum, i) => sum + i.qty, 0), [cart]);

  function toggleFavorite(storeId: string) {
    setFavorites((prev) => {
      const next = prev.includes(storeId) ? prev.filter((id) => id !== storeId) : [...prev, storeId];
      try {
        localStorage.setItem('jeeplee_favs_v15', JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }

  async function openStore(store: Store) {
    setActiveStore(store);
    setMenuCategory('الكل');
    setInStoreSearch('');
    setLoadingProducts(true);
    const { data } = await supabase
      .from('products')
      .select('*')
      .eq('store_id', store.id)
      .eq('is_available', true)
      .order('sort_order');
    setStoreProducts((data as Product[]) || []);
    setLoadingProducts(false);
  }

  const productCategories = useMemo(() => {
    const set = new Set<string>(['الكل']);
    storeProducts.forEach((p) => {
      if (p.category_tab) set.add(p.category_tab);
    });
    return Array.from(set);
  }, [storeProducts]);

  const visibleProducts = useMemo(() => {
    const q = inStoreSearch.trim().toLowerCase();
    return storeProducts.filter((p) => {
      if (menuCategory !== 'الكل' && p.category_tab !== menuCategory) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || (p.description || '').toLowerCase().includes(q);
    });
  }, [storeProducts, menuCategory, inStoreSearch]);

  function openProductDetail(prod: Product) {
    if (!activeStore) return;
    if (!activeStore.is_open) {
      showToast(locale === 'ar' ? 'هذا المتجر مغلق حالياً' : 'Store is currently closed');
      return;
    }
    setVariantProduct(prod);
    setSelectedVariantIdx(0);
    setProductQty(1);
    setProductNote('');
  }

  function addItemToCart(prod: Product, variant?: ProductVariant, qty = 1, notes = '') {
    if (!activeStore) return;
    const guard = canAddToCart(cart, activeStore.id, false);
    if (!guard.allowed) {
      showToast(guard.reason || 'لا يمكن خلط منتجات من متاجر مختلفة');
      return;
    }
    const vLabel = variant ? variant.label || variant.name || '' : '';
    const unitPrice = variant ? Number(variant.price) : Number(prod.discount_price || prod.price);
    const key = buildCartItemKey(prod.id, vLabel);

    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + qty, notes: notes || i.notes } : i));
      }
      return [
        ...prev,
        {
          key,
          storeId: activeStore.id,
          storeName: activeStore.name,
          productId: prod.id,
          name: prod.name,
          variantLabel: vLabel,
          unitPrice,
          qty,
          notes,
        },
      ];
    });
    setVariantProduct(null);
    showToast(locale === 'ar' ? `أُضيف ${prod.name} إلى الحقيبة` : `Added ${prod.name}`);
  }

  function updateCartQty(key: string, delta: number) {
    setCart((prev) =>
      prev.map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i)).filter((i) => i.qty > 0)
    );
  }

  function captureGps() {
    if (!navigator.geolocation) {
      showToast(locale === 'ar' ? 'المتصفح لا يدعم GPS' : 'Geolocation unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckoutGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        showToast(locale === 'ar' ? 'تم التقاط إحداثيات موقعك' : 'GPS location saved');
      },
      () => showToast(locale === 'ar' ? 'تعذر الوصول إلى الموقع' : 'GPS failed')
    );
  }

  async function submitCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (submittingOrder || cart.length === 0) return;
    if (!checkoutName.trim() || !checkoutPhone.trim() || !selectedZone) {
      showToast(locale === 'ar' ? 'أكمل الاسم ورقم الجوال والمنطقة' : 'Complete name, phone & zone');
      return;
    }
    setSubmittingOrder(true);
    const orderRef = `JL-${Date.now().toString().slice(-6)}`;
    try {
      const { data: ordData, error: ordErr } = await supabase
        .from('orders')
        .insert({
          order_ref: orderRef,
          user_id: userId,
          zone_id: selectedZone.id,
          zone_name: selectedZone.name,
          customer_name: checkoutName.trim(),
          customer_phone: checkoutPhone.trim(),
          address_text: checkoutAddress.trim(),
          lat: checkoutGps?.lat ?? null,
          lng: checkoutGps?.lng ?? null,
          payment_method: checkoutPayment,
          subtotal: cartTotals.subtotal,
          delivery_fee: cartTotals.deliveryFee,
          total: cartTotals.finalTotal,
          notes: checkoutNotes.trim(),
          status: 'pending',
        })
        .select('id')
        .single();

      if (!ordErr && ordData?.id) {
        await supabase.from('order_items').insert(
          cart.map((item) => ({
            order_id: ordData.id,
            store_id: item.storeId,
            store_name: item.storeName,
            product_id: item.productId,
            product_name: item.name,
            variant_label: item.variantLabel,
            unit_price: item.unitPrice,
            qty: item.qty,
            line_total: item.unitPrice * item.qty,
          }))
        );
        if (userId) loadUserData(userId);
      }

      const itemsLines = cart
        .map(
          (i, idx) =>
            `${idx + 1}. [${i.storeName}] ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.qty} = ${formatNumber(i.unitPrice * i.qty)} ريال`
        )
        .join('\n');
      const gpsLine = checkoutGps
        ? `\n📍 الموقع: https://maps.google.com/?q=${checkoutGps.lat},${checkoutGps.lng}`
        : '';

      const msg = [
        `🚀 *طلب جديد — JEEPLEE MARKET*`,
        `🆔 المرجع: *${orderRef}*`,
        `👤 الاسم: ${checkoutName.trim()}`,
        `📱 الجوال: ${checkoutPhone.trim()}`,
        `📍 المنطقة: ${selectedZone.name} (${formatNumber(cartTotals.deliveryFee)} ريال)`,
        `🏠 العنوان: ${checkoutAddress.trim() || 'غير محدد'}${gpsLine}`,
        checkoutNotes.trim() ? `📝 ملاحظات: ${checkoutNotes.trim()}` : '',
        `\n🛒 *المنتجات:*\n${itemsLines}`,
        `\n✅ *الإجمالي النهائي: ${formatNumber(cartTotals.finalTotal)} ريال*`,
      ]
        .filter(Boolean)
        .join('\n');

      openWhatsApp(SITE_DEFAULTS.whatsappOrders, msg);
      setCart([]);
      setCheckoutNotes('');
      setActiveView('orders');
      showToast(locale === 'ar' ? `تم تسجيل الطلب ${orderRef}` : `Order ${orderRef} confirmed`);
    } catch {
      showToast(locale === 'ar' ? 'تعذر إرسال الطلب' : 'Checkout failed');
    } finally {
      setSubmittingOrder(false);
    }
  }

  async function verifyPlusCode(e: React.FormEvent) {
    e.preventDefault();
    const code = plusCodeInput.trim();
    if (!code) return;
    setPlusChecking(true);
    try {
      const { data } = await supabase
        .from('profiles')
        .select('full_name, plus_code, plus_balance, plus_expires_at')
        .ilike('plus_code', code)
        .maybeSingle();
      if (data) {
        const mem = {
          name: data.full_name || 'مشترك بلس',
          code: data.plus_code || code,
          balance: Number(data.plus_balance || 0),
          expiresAt: data.plus_expires_at || '-',
        };
        setPlusMember(mem);
        setCheckoutPayment('plus');
        localStorage.setItem('jeeplee_plus_member_v2', JSON.stringify(mem));
        showToast(locale === 'ar' ? 'تم تفعيل جيب لي بلس+' : 'Plus+ activated');
        return;
      }
      const sheetUrl =
        'https://script.google.com/macros/s/AKfycbzVDUcFNJX0bHmPUDvyyRxNWkrNpj3bsbp_G1pOmkGJq9tc9oR6dEQdAZHXDJ70IU3qqA/exec';
      const resp = await fetch(`${sheetUrl}?action=checkVip&code=${encodeURIComponent(code)}`);
      const json = await resp.json();
      if (json && (json.ok || json.found) && json.subscriber) {
        const sub = json.subscriber;
        const mem = {
          name: sub.name || 'مشترك بلس',
          code: sub.code || code,
          balance: Number(sub.balance || 0),
          expiresAt: sub.expiry || '-',
        };
        setPlusMember(mem);
        setCheckoutPayment('plus');
        localStorage.setItem('jeeplee_plus_member_v2', JSON.stringify(mem));
        showToast(locale === 'ar' ? 'تم تفعيل جيب لي بلس+' : 'Plus+ activated');
        return;
      }
      showToast(locale === 'ar' ? 'كود غير صحيح' : 'Invalid code');
    } catch {
      showToast(locale === 'ar' ? 'تعذر التحقق حالياً' : 'Verification error');
    } finally {
      setPlusChecking(false);
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(authEmail)) {
      showToast(locale === 'ar' ? 'البريد غير صالح' : 'Invalid email');
      return;
    }
    const passErr = validatePassword(authPassword);
    if (passErr) {
      showToast(passErr);
      return;
    }
    setAuthBusy(true);
    try {
      if (authMode === 'login') {
        const { error } = await supabase.auth.signInWithPassword({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) showToast(translateAuthError(error.message));
        else showToast(locale === 'ar' ? 'أهلاً بك مجدداً' : 'Signed in');
      } else {
        const { data, error } = await supabase.auth.signUp({
          email: authEmail.trim(),
          password: authPassword,
        });
        if (error) {
          showToast(translateAuthError(error.message));
        } else if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            full_name: authName.trim() || 'عميل جيب لي',
            phone: authPhone.trim() || null,
            role: 'customer',
          });
          showToast(locale === 'ar' ? 'تم إنشاء الحساب' : 'Account created');
        }
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function saveNewAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!userId || !newAddrText.trim()) return;
    const { error } = await supabase.from('addresses').insert({
      user_id: userId,
      label: newAddrLabel.trim() || 'عنوان',
      zone_id: selectedZone?.id || null,
      address_text: newAddrText.trim(),
    });
    if (!error) {
      setNewAddrText('');
      loadUserData(userId);
      showToast(locale === 'ar' ? 'تم حفظ العنوان' : 'Address saved');
    }
  }

  const currentBanner = banners[spotlightIdx % banners.length] || banners[0];
  const currentBannerImg = currentBanner ? resolveBannerImage(currentBanner) : null;

  return (
    <div className="ed-shell">
      <div className="ed-toast-stack" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className="ed-toast">
            {item.text}
          </div>
        ))}
      </div>

      {/* 1. ARCHITECTURAL SWISS MASTHEAD */}
      <header className="ed-masthead">
        <div className="ed-wrap ed-masthead-inner">
          <button type="button" className="ed-brand-mark" onClick={() => setActiveView('home')}>
            <span className="ed-logo-frame">
              <img src="/assets/logo-main.webp" alt="JeepLee Market" />
            </span>
            <div>
              <div className="ed-wordmark">
                <span>JEEPLEE MARKET</span>
                <span className="ed-red-dot" aria-hidden="true" />
              </div>
              <div className="ed-brand-sub">
                {locale === 'ar' ? 'سيئون · الغرفة · حضرموت' : 'Seiyun · Al-Ghurfah · Hadramout'}
              </div>
            </div>
          </button>

          <div className="ed-masthead-controls">
            {zones.length > 0 && (
              <select
                aria-label={locale === 'ar' ? 'اختر المنطقة' : 'Select zone'}
                className="ed-zone-pill"
                value={selectedZone?.id || ''}
                onChange={(e) => setSelectedZoneId(e.target.value)}
              >
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
            )}
            <Link href="/track" className="ed-ghost-btn">
              {locale === 'ar' ? 'تتبع' : 'Track'}
            </Link>
            <button type="button" className="ed-ghost-btn" onClick={toggleLocale}>
              {locale === 'ar' ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>
      </header>

      <main className="ed-wrap">
        {/* ==================== VIEW 1: EDITORIAL MARKETPLACE HOME ==================== */}
        {activeView === 'home' && (
          <>
            {/* 2. ASYMMETRIC SWISS SPLIT HERO */}
            <section className="ed-hero">
              <div className="ed-hero-grid">
                <div className="ed-hero-copy">
                  <div>
                    <div className="ed-kicker">
                      <span className="ed-kicker-bar" />
                      <span>{locale === 'ar' ? 'السوق الرقمي الموحد' : 'UNIFIED DIGITAL MARKETPLACE'}</span>
                    </div>
                    <h1 className="ed-headline" style={{ marginTop: 12 }}>
                      {locale === 'ar' ? (
                        <>
                          كل ما تحتاجه.
                          <br />
                          <span className="ed-headline-accent">في مكان واحد.</span>
                        </>
                      ) : (
                        <>
                          Everything you need.
                          <br />
                          <span className="ed-headline-accent">In one place.</span>
                        </>
                      )}
                    </h1>
                    <p className="ed-lead" style={{ marginTop: 12 }}>
                      {locale === 'ar'
                        ? 'اكتشف المتاجر والمطاعم والخدمات في سيئون وضواحيها بتجربة شراء مباشرة، سريعة، وواضحة الأسعار.'
                        : 'Discover local merchants, dining, and on-demand services across Seiyun and Hadramout with transparent pricing.'}
                    </p>
                  </div>

                  <form
                    className="ed-search-bar"
                    onSubmit={(e) => {
                      e.preventDefault();
                      document.getElementById('storesDirectory')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    <input
                      type="search"
                      className="ed-search-input"
                      aria-label={t(locale, 'searchPlaceholder')}
                      placeholder={t(locale, 'searchPlaceholder')}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                    <button type="submit" className="ed-search-btn">
                      {locale === 'ar' ? 'بحث' : 'Search'}
                    </button>
                  </form>

                  <div className="ed-metrics-strip">
                    <div>
                      <div className="ed-metric-val">{openStoresCount}</div>
                      <div className="ed-metric-lbl">{locale === 'ar' ? 'متجر مفتوح الآن' : 'Open Stores'}</div>
                    </div>
                    <div>
                      <div className="ed-metric-val">{zones.length}</div>
                      <div className="ed-metric-lbl">{locale === 'ar' ? 'منطقة تغطية' : 'Delivery Zones'}</div>
                    </div>
                    <div>
                      <div className="ed-metric-val" style={{ color: '#D90429' }}>
                        {formatNumber(deliveryFee)}
                      </div>
                      <div className="ed-metric-lbl">
                        {selectedZone ? `${selectedZone.name} (${t(locale, 'currency')})` : t(locale, 'currency')}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Editorial Spotlight Frame */}
                {currentBanner && (
                  <aside className="ed-spotlight">
                    <div
                      className="ed-spotlight-media"
                      onClick={() => {
                        if (currentBanner.action_url?.startsWith('http')) {
                          window.open(currentBanner.action_url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                    >
                      {currentBannerImg ? (
                        <img src={currentBannerImg} alt={currentBanner.title} />
                      ) : (
                        <div style={{ padding: 24, color: '#FFFFFF' }}>{currentBanner.title}</div>
                      )}
                    </div>
                    <div className="ed-spotlight-foot">
                      <div>
                        <div className="ed-spotlight-index">
                          0{(spotlightIdx % banners.length) + 1} / 0{banners.length}
                        </div>
                        <div className="ed-spotlight-title">{currentBanner.title}</div>
                      </div>
                      <div className="ed-dot-nav">
                        {banners.map((b, i) => (
                          <button
                            key={b.id}
                            type="button"
                            aria-label={`Slide ${i + 1}`}
                            className={`ed-dot-btn ${i === spotlightIdx % banners.length ? 'is-active' : ''}`}
                            onClick={() => setSpotlightIdx(i)}
                          />
                        ))}
                      </div>
                    </div>
                  </aside>
                )}
              </div>
            </section>

            {/* 3. ARCHITECTURAL BENTO DEPARTMENT INDEX */}
            <section className="ed-section" aria-label="Departments">
              <div className="ed-section-bar">
                <div>
                  <span className="ed-sec-num">01 / {locale === 'ar' ? 'الأقسام' : 'DEPARTMENTS'}</span>
                  <h2 className="ed-sec-title">{locale === 'ar' ? 'تصفح حسب النشاط' : 'Browse by Vertical'}</h2>
                </div>
              </div>

              <div className="ed-bento-cats">
                <button
                  type="button"
                  className={`ed-cat-tile ${selectedSection === 'all' ? 'is-active' : ''}`}
                  onClick={() => setSelectedSection('all')}
                >
                  <div className="ed-cat-tile-top">
                    <span>00</span>
                    <span>{stores.length} {locale === 'ar' ? 'متجر' : 'stores'}</span>
                  </div>
                  <div className="ed-cat-tile-name">
                    {locale === 'ar' ? 'جميع متاجر جيب لي ماركت' : 'All Marketplace Stores'}
                  </div>
                </button>

                {sections.map((sec, idx) => (
                  <button
                    key={sec.id}
                    type="button"
                    className={`ed-cat-tile ${selectedSection === sec.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedSection(sec.id)}
                  >
                    <div className="ed-cat-tile-top">
                      <span>{String(idx + 1).padStart(2, '0')}</span>
                      <span>{sec.icon || ''}</span>
                    </div>
                    <div className="ed-cat-tile-name">{sec.name}</div>
                  </button>
                ))}
              </div>
            </section>

            {/* 4. ASYMMETRIC EDITORIAL STORE DIRECTORY */}
            <section className="ed-section" id="storesDirectory" aria-label="Stores Directory">
              <div className="ed-section-bar">
                <div>
                  <span className="ed-sec-num">02 / {locale === 'ar' ? 'المتاجر' : 'MERCHANTS'}</span>
                  <h2 className="ed-sec-title">
                    {locale === 'ar' ? 'دليل المتاجر المختارة' : 'Curated Merchants'} ({filteredStores.length})
                  </h2>
                </div>

                <div className="ed-filter-strip">
                  <button
                    type="button"
                    className={`ed-filter-chip ${storeFilter === 'all' ? 'is-active' : ''}`}
                    onClick={() => setStoreFilter('all')}
                  >
                    {locale === 'ar' ? 'الكل' : 'All'}
                  </button>
                  <button
                    type="button"
                    className={`ed-filter-chip ${storeFilter === 'open' ? 'is-active' : ''}`}
                    onClick={() => setStoreFilter('open')}
                  >
                    {locale === 'ar' ? 'مفتوح الآن' : 'Open Now'}
                  </button>
                  <button
                    type="button"
                    className={`ed-filter-chip ${storeFilter === 'favorites' ? 'is-active' : ''}`}
                    onClick={() => setStoreFilter('favorites')}
                  >
                    {locale === 'ar' ? `المفضلة (${favorites.length})` : `Saved (${favorites.length})`}
                  </button>
                </div>
              </div>

              {loadingCatalog ? (
                <div className="ed-card">{t(locale, 'loading')}</div>
              ) : filteredStores.length === 0 ? (
                <div className="ed-card">
                  {locale === 'ar' ? 'لا توجد متاجر مطابقة لبحثك حالياً.' : 'No matching stores found.'}
                </div>
              ) : (
                <>
                  {/* Feature Lead Store (Asymmetric Split Card) */}
                  {leadStore && (
                    <article className="ed-feature-store">
                      <div className="ed-feature-visual">
                        <img src={resolveStoreLogo(leadStore)} alt={leadStore.name} />
                      </div>
                      <div className="ed-feature-body">
                        <div>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <span className={`ed-status-tag ${leadStore.is_open ? 'ed-status-open' : 'ed-status-closed'}`}>
                              {leadStore.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                            </span>
                            <button
                              type="button"
                              className="ed-ghost-btn"
                              onClick={() => toggleFavorite(leadStore.id)}
                            >
                              {favorites.includes(leadStore.id) ? '♥' : '♡'}
                            </button>
                          </div>
                          <h3 style={{ fontSize: '1.4rem', fontWeight: 800, marginTop: 10 }}>{leadStore.name}</h3>
                          <p style={{ fontSize: '0.88rem', color: '#71717A', marginTop: 4 }}>
                            {leadStore.category_label} {leadStore.delivery_time ? `· ${leadStore.delivery_time}` : ''}
                          </p>
                          {leadStore.description && (
                            <p style={{ fontSize: '0.88rem', color: '#3A3A3C', marginTop: 10 }}>
                              {leadStore.description}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          className={leadStore.is_open ? 'ed-btn-red' : 'ed-btn-ink'}
                          onClick={() => openStore(leadStore)}
                        >
                          {locale === 'ar' ? 'استكشف المتجر والمنتجات ←' : 'Explore Store & Menu →'}
                        </button>
                      </div>
                    </article>
                  )}

                  {/* Secondary Editorial Grid */}
                  <div className="ed-stores-grid">
                    {secondaryStores.map((store, idx) => {
                      const isFav = favorites.includes(store.id);
                      return (
                        <article key={store.id} className="ed-store-tile">
                          <div>
                            <div className="ed-store-head">
                              <img
                                src={resolveStoreLogo(store)}
                                alt={store.name}
                                className="ed-store-thumb"
                                loading="lazy"
                              />
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                                <span className={`ed-status-tag ${store.is_open ? 'ed-status-open' : 'ed-status-closed'}`}>
                                  {store.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                                </span>
                                <button
                                  type="button"
                                  aria-label="Favorite"
                                  className="ed-ghost-btn"
                                  style={{ width: 32, height: 32, padding: 0 }}
                                  onClick={() => toggleFavorite(store.id)}
                                >
                                  {isFav ? '♥' : '♡'}
                                </button>
                              </div>
                            </div>
                            <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#71717A', marginTop: 12 }}>
                              {String(idx + 2).padStart(2, '0')} · {store.category_label}
                            </div>
                            <h3 style={{ fontSize: '1.05rem', fontWeight: 800, marginTop: 2 }}>{store.name}</h3>
                            {store.delivery_time && (
                              <div style={{ fontSize: '0.78rem', color: '#71717A', marginTop: 4 }}>
                                {store.delivery_time}
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            className={store.is_open ? 'ed-btn-ink' : 'ed-btn-outline'}
                            onClick={() => openStore(store)}
                          >
                            {locale === 'ar' ? 'فتح المتجر' : 'Open Store'}
                          </button>
                        </article>
                      );
                    })}
                  </div>
                </>
              )}
            </section>

            {/* 5. QUIET LUXURY BLACK BAND — JEEPLEE PLUS+ */}
            <section className="ed-section" style={{ borderBottom: 'none' }} id="jeepleePlusSection">
              <div className="ed-plus-band">
                <div>
                  <span className="ed-sec-num">03 / MEMBERSHIP</span>
                  <h3>{locale === 'ar' ? 'عضوية جيب لي بلس+' : 'JeepLee Plus+ Membership'}</h3>
                  <p>
                    {locale === 'ar'
                      ? 'فعّل كود اشتراكك لاستخدام رصيدك المباشر وخصومات التوصيل على جميع طلبات السوق.'
                      : 'Activate your Plus+ code to apply balance and priority delivery perks.'}
                  </p>
                </div>

                {plusMember ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    <div>
                      <strong>{plusMember.name}</strong> ({plusMember.code})
                      <div style={{ color: '#FF6B81', fontWeight: 800, marginTop: 4 }}>
                        {formatCurrencyLocalized(plusMember.balance, locale)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="ed-ghost-btn"
                      onClick={() => {
                        setPlusMember(null);
                        localStorage.removeItem('jeeplee_plus_member_v2');
                        if (checkoutPayment === 'plus') setCheckoutPayment('cash');
                      }}
                    >
                      {locale === 'ar' ? 'إلغاء الربط' : 'Unlink'}
                    </button>
                  </div>
                ) : (
                  <form onSubmit={verifyPlusCode} style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="ed-input"
                      style={{ background: '#FFFFFF' }}
                      placeholder={locale === 'ar' ? 'أدخل كود بلس+' : 'Enter Plus+ code'}
                      value={plusCodeInput}
                      onChange={(e) => setPlusCodeInput(e.target.value)}
                    />
                    <button type="submit" className="ed-btn-red" style={{ width: 'auto', whiteSpace: 'nowrap' }} disabled={plusChecking}>
                      {plusChecking ? '...' : locale === 'ar' ? 'تفعيل' : 'Activate'}
                    </button>
                  </form>
                )}
              </div>
            </section>
          </>
        )}

        {/* ==================== VIEW 2: SERVICES ==================== */}
        {activeView === 'services' && (
          <ServicesView
            locale={locale}
            userId={userId}
            defaultName={checkoutName}
            defaultPhone={checkoutPhone}
            zones={zones}
            onNotify={showToast}
            onOrderSaved={() => {
              if (userId) loadUserData(userId);
            }}
          />
        )}

        {/* ==================== VIEW 3: CART & CHECKOUT ==================== */}
        {activeView === 'cart' && (
          <section className="ed-section" style={{ borderBottom: 'none' }}>
            <div className="ed-section-bar">
              <div>
                <span className="ed-sec-num">CHECKOUT</span>
                <h2 className="ed-sec-title">{locale === 'ar' ? 'حقيبة التسوق وإتمام الطلب' : 'Bag & Checkout'}</h2>
              </div>
              {cart.length > 0 && (
                <button type="button" className="ed-btn-outline" onClick={() => setCart([])}>
                  {locale === 'ar' ? 'إفراغ الحقيبة' : 'Clear Bag'}
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="ed-card" style={{ textAlign: 'center', padding: 36 }}>
                <p style={{ color: '#71717A', marginBottom: 16 }}>
                  {locale === 'ar' ? 'حقيبة التسوق فارغة حالياً.' : 'Your bag is currently empty.'}
                </p>
                <button type="button" className="ed-btn-red" style={{ maxWidth: 260 }} onClick={() => setActiveView('home')}>
                  {locale === 'ar' ? 'استكشاف السوق' : 'Explore Marketplace'}
                </button>
              </div>
            ) : (
              <div className="ed-hero-grid">
                <div className="ed-card">
                  {cart.map((item) => (
                    <div
                      key={item.key}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '12px 0',
                        borderBottom: '1px solid #E5E5E5',
                        gap: 10,
                      }}
                    >
                      <div>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#71717A' }}>
                          {item.storeName} {item.variantLabel ? `· ${item.variantLabel}` : ''}
                        </div>
                        <div className="ed-prod-price">{formatCurrencyLocalized(item.unitPrice * item.qty, locale)}</div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button type="button" className="ed-btn-outline" onClick={() => updateCartQty(item.key, -1)}>
                          -
                        </button>
                        <strong>{item.qty}</strong>
                        <button type="button" className="ed-btn-outline" onClick={() => updateCartQty(item.key, 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  ))}
                  <div style={{ marginTop: 14, display: 'grid', gap: 6, fontSize: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{locale === 'ar' ? 'المجموع' : 'Subtotal'}</span>
                      <strong>{formatCurrencyLocalized(cartTotals.subtotal, locale)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{locale === 'ar' ? 'التوصيل' : 'Delivery'}</span>
                      <strong>{formatCurrencyLocalized(cartTotals.deliveryFee, locale)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.08rem', color: '#D90429', fontWeight: 800 }}>
                      <span>{locale === 'ar' ? 'الإجمالي النهائي' : 'Total'}</span>
                      <span>{formatCurrencyLocalized(cartTotals.finalTotal, locale)}</span>
                    </div>
                  </div>
                </div>

                <form onSubmit={submitCheckout} className="ed-card" style={{ display: 'grid', gap: 10 }}>
                  <h3 style={{ fontSize: '1rem' }}>{locale === 'ar' ? 'تأكيد التوصيل والدفع' : 'Delivery & Payment'}</h3>
                  {addresses.length > 0 && (
                    <select
                      className="ed-input"
                      defaultValue=""
                      onChange={(e) => {
                        const found = addresses.find((a) => a.id === e.target.value);
                        if (found) {
                          setCheckoutAddress(found.address_text);
                          if (found.zone_id) setSelectedZoneId(found.zone_id);
                        }
                      }}
                    >
                      <option value="">{locale === 'ar' ? 'اختر عنواناً محفوظاً' : 'Saved address'}</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}: {a.address_text}
                        </option>
                      ))}
                    </select>
                  )}
                  <input className="ed-input" placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full name'} value={checkoutName} onChange={(e) => setCheckoutName(e.target.value)} required />
                  <input className="ed-input" type="tel" placeholder={locale === 'ar' ? 'رقم الجوال' : 'Phone'} value={checkoutPhone} onChange={(e) => setCheckoutPhone(e.target.value)} required />
                  <select className="ed-input" value={selectedZone?.id || ''} onChange={(e) => setSelectedZoneId(e.target.value)} required>
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} — {formatCurrencyLocalized(z.delivery_fee, locale)}
                      </option>
                    ))}
                  </select>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input className="ed-input" placeholder={locale === 'ar' ? 'العنوان وأقرب معلم' : 'Address'} value={checkoutAddress} onChange={(e) => setCheckoutAddress(e.target.value)} />
                    <button type="button" className="ed-btn-outline" onClick={captureGps}>GPS</button>
                  </div>
                  <select className="ed-input" value={checkoutPayment} onChange={(e) => setCheckoutPayment(e.target.value as 'cash' | 'deposit' | 'plus')}>
                    <option value="cash">{locale === 'ar' ? 'كاش عند الاستلام' : 'Cash on Delivery'}</option>
                    <option value="deposit">{locale === 'ar' ? 'إيداع بنكي / محفظة' : 'Bank / Wallet Transfer'}</option>
                    {plusMember && <option value="plus">{locale === 'ar' ? 'رصيد جيب لي بلس+' : 'Plus+ Balance'}</option>}
                  </select>
                  <textarea className="ed-input" rows={2} placeholder={locale === 'ar' ? 'ملاحظات (اختياري)' : 'Notes'} value={checkoutNotes} onChange={(e) => setCheckoutNotes(e.target.value)} />
                  <button type="submit" className="ed-btn-red" disabled={submittingOrder}>
                    {submittingOrder ? '...' : locale === 'ar' ? 'تأكيد وإرسال الطلب' : 'Confirm Order'}
                  </button>
                </form>
              </div>
            )}
          </section>
        )}

        {/* ==================== VIEW 4: ORDERS ==================== */}
        {activeView === 'orders' && (
          <section className="ed-section" style={{ borderBottom: 'none' }}>
            <div className="ed-section-bar">
              <div>
                <span className="ed-sec-num">LIVE ORDERS</span>
                <h2 className="ed-sec-title">{locale === 'ar' ? 'سجل الطلبات والتتبع' : 'Orders & Tracking'}</h2>
              </div>
              <Link href="/track" className="ed-ghost-btn">
                {locale === 'ar' ? 'صفحة التتبع المباشر ←' : 'Live Tracker →'}
              </Link>
            </div>
            {!userId ? (
              <div className="ed-card">
                <p style={{ color: '#71717A', marginBottom: 12 }}>
                  {locale === 'ar' ? 'سجّل الدخول لعرض طلباتك وتحديثاتها الفورية.' : 'Sign in to view your orders.'}
                </p>
                <button type="button" className="ed-btn-ink" style={{ maxWidth: 220 }} onClick={() => setActiveView('account')}>
                  {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="ed-card">{t(locale, 'noData')}</div>
            ) : (
              orders.map((ord) => (
                <article key={ord.id} className="ed-card" style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                  <div>
                    <strong>{ord.order_ref}</strong> — {ord.zone_name}
                    <div style={{ fontSize: '0.82rem', color: '#71717A', marginTop: 4 }}>{ord.address_text || '-'}</div>
                  </div>
                  <div style={{ textAlign: 'end' }}>
                    <span className={`ed-status-tag ${ord.status === 'delivered' ? 'ed-status-open' : 'ed-status-closed'}`}>
                      {translateOrderStatusLocalized(ord.status, locale)}
                    </span>
                    <div className="ed-prod-price" style={{ marginTop: 6 }}>
                      {formatCurrencyLocalized(ord.total, locale)}
                    </div>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* ==================== VIEW 5: ACCOUNT & PORTALS ==================== */}
        {activeView === 'account' && (
          <section className="ed-section" style={{ borderBottom: 'none' }}>
            <div className="ed-section-bar">
              <div>
                <span className="ed-sec-num">ACCOUNT</span>
                <h2 className="ed-sec-title">{locale === 'ar' ? 'الحساب والعناوين والبوابات' : 'Account & Portals'}</h2>
              </div>
            </div>

            {!userId ? (
              <form onSubmit={handleAuth} className="ed-card" style={{ display: 'grid', gap: 10, maxWidth: 480 }}>
                <div className="ed-filter-strip">
                  <button type="button" className={`ed-filter-chip ${authMode === 'login' ? 'is-active' : ''}`} onClick={() => setAuthMode('login')}>
                    {locale === 'ar' ? 'دخول' : 'Sign In'}
                  </button>
                  <button type="button" className={`ed-filter-chip ${authMode === 'signup' ? 'is-active' : ''}`} onClick={() => setAuthMode('signup')}>
                    {locale === 'ar' ? 'حساب جديد' : 'Register'}
                  </button>
                </div>
                {authMode === 'signup' && (
                  <>
                    <input className="ed-input" placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full name'} value={authName} onChange={(e) => setAuthName(e.target.value)} required />
                    <input className="ed-input" type="tel" placeholder={locale === 'ar' ? 'رقم الجوال' : 'Phone'} value={authPhone} onChange={(e) => setAuthPhone(e.target.value)} />
                  </>
                )}
                <input className="ed-input" type="email" placeholder={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'} value={authEmail} onChange={(e) => setAuthEmail(e.target.value)} required />
                <input className="ed-input" type="password" placeholder={locale === 'ar' ? 'كلمة المرور' : 'Password'} value={authPassword} onChange={(e) => setAuthPassword(e.target.value)} required />
                <button type="submit" className="ed-btn-red" disabled={authBusy}>
                  {authBusy ? '...' : authMode === 'login' ? (locale === 'ar' ? 'تسجيل الدخول' : 'Sign In') : (locale === 'ar' ? 'إنشاء حساب' : 'Create Account')}
                </button>
              </form>
            ) : (
              <div className="ed-hero-grid">
                <div className="ed-card">
                  <strong>{profile?.full_name || 'عميل جيب لي'}</strong>
                  <div style={{ fontSize: '0.84rem', color: '#71717A', marginTop: 4 }}>
                    {userEmail} · {profile?.phone || '-'}
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                    <Link href="/track" className="ed-ghost-btn">{t(locale, 'trackOrder')}</Link>
                    {profile && canAccessPortal(profile.role, 'courier') && (
                      <Link href="/courier" className="ed-ghost-btn">{t(locale, 'courierPortal')}</Link>
                    )}
                    {profile && canAccessPortal(profile.role, 'store') && (
                      <Link href="/store-portal" className="ed-ghost-btn">{t(locale, 'storePortal')}</Link>
                    )}
                    {profile && canAccessPortal(profile.role, 'admin') && (
                      <Link href="/admin" className="ed-ghost-btn">{t(locale, 'adminPortal')}</Link>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ed-btn-outline"
                    style={{ marginTop: 16, color: '#D90429', width: '100%' }}
                    onClick={async () => {
                      await supabase.auth.signOut();
                      showToast(locale === 'ar' ? 'تم تسجيل الخروج' : 'Signed out');
                    }}
                  >
                    {locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                  </button>
                </div>

                <div className="ed-card">
                  <h3 style={{ fontSize: '0.96rem', marginBottom: 10 }}>
                    {locale === 'ar' ? 'العناوين المحفوظة' : 'Saved Addresses'}
                  </h3>
                  {addresses.map((addr) => (
                    <div key={addr.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderBottom: '1px solid #E5E5E5' }}>
                      <span><strong>{addr.label}:</strong> {addr.address_text}</span>
                      <button
                        type="button"
                        className="ed-ghost-btn"
                        onClick={async () => {
                          await supabase.from('addresses').delete().eq('id', addr.id);
                          loadUserData(userId);
                        }}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  <form onSubmit={saveNewAddress} style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                    <input className="ed-input" placeholder={locale === 'ar' ? 'التسمية (المنزل/العمل)' : 'Label'} value={newAddrLabel} onChange={(e) => setNewAddrLabel(e.target.value)} />
                    <input className="ed-input" placeholder={locale === 'ar' ? 'العنوان التفصيلي' : 'Address'} value={newAddrText} onChange={(e) => setNewAddrText(e.target.value)} required />
                    <button type="submit" className="ed-btn-ink">{locale === 'ar' ? '+ حفظ العنوان' : '+ Save Address'}</button>
                  </form>
                </div>
              </div>
            )}
          </section>
        )}
      </main>

      {/* ==================== STORE ATELIER DRAWER ==================== */}
      {activeStore && (
        <div className="ed-overlay" role="dialog" aria-modal="true" onClick={() => setActiveStore(null)}>
          <div className="ed-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ed-sheet-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <img src={resolveStoreLogo(activeStore)} alt={activeStore.name} className="ed-store-thumb" />
                <div>
                  <h2 style={{ fontSize: '1.1rem', fontWeight: 800 }}>{activeStore.name}</h2>
                  <span className={`ed-status-tag ${activeStore.is_open ? 'ed-status-open' : 'ed-status-closed'}`}>
                    {activeStore.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                  </span>
                </div>
              </div>
              <button type="button" className="ed-ghost-btn" onClick={() => setActiveStore(null)}>✕</button>
            </div>
            <div className="ed-sheet-body">
              <input
                type="search"
                className="ed-input"
                style={{ marginBottom: 12 }}
                placeholder={locale === 'ar' ? 'ابحث في منتجات المتجر...' : 'Search products...'}
                value={inStoreSearch}
                onChange={(e) => setInStoreSearch(e.target.value)}
              />
              <div className="ed-filter-strip" style={{ marginBottom: 14 }}>
                {productCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`ed-filter-chip ${menuCategory === cat ? 'is-active' : ''}`}
                    onClick={() => setMenuCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
              {loadingProducts ? (
                <p>{t(locale, 'loading')}</p>
              ) : visibleProducts.length === 0 ? (
                <p style={{ color: '#71717A' }}>{t(locale, 'noData')}</p>
              ) : (
                <div className="ed-products-grid">
                  {visibleProducts.map((prod) => {
                    const hasVariants = Array.isArray(prod.variants) && prod.variants.length > 0;
                    return (
                      <div key={prod.id} className="ed-prod-card">
                        <div>
                          <strong style={{ fontSize: '0.96rem' }}>{prod.name}</strong>
                          {prod.description && (
                            <p style={{ fontSize: '0.78rem', color: '#71717A', marginTop: 4 }}>{prod.description}</p>
                          )}
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                          <span className="ed-prod-price">
                            {hasVariants
                              ? `${locale === 'ar' ? 'من' : 'From'} ${formatCurrencyLocalized(
                                  Math.min(...prod.variants.map((v) => Number(v.price))),
                                  locale
                                )}`
                              : formatCurrencyLocalized(Number(prod.discount_price || prod.price), locale)}
                          </span>
                          <button
                            type="button"
                            className="ed-btn-red"
                            style={{ width: 'auto', padding: '7px 14px' }}
                            onClick={() =>
                              hasVariants ? openProductDetail(prod) : addItemToCart(prod, undefined, 1)
                            }
                          >
                            {locale === 'ar' ? '+ أضف' : '+ Add'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PRODUCT VARIANT ATELIER ==================== */}
      {variantProduct && (
        <div className="ed-overlay" role="dialog" aria-modal="true" onClick={() => setVariantProduct(null)}>
          <div className="ed-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="ed-sheet-head">
              <h2 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{variantProduct.name}</h2>
              <button type="button" className="ed-ghost-btn" onClick={() => setVariantProduct(null)}>✕</button>
            </div>
            <div className="ed-sheet-body" style={{ display: 'grid', gap: 14 }}>
              {variantProduct.description && <p style={{ fontSize: '0.86rem', color: '#3A3A3C' }}>{variantProduct.description}</p>}
              <div className="ed-filter-strip">
                {variantProduct.variants.map((v, idx) => (
                  <button
                    key={idx}
                    type="button"
                    className={`ed-filter-chip ${selectedVariantIdx === idx ? 'is-active' : ''}`}
                    onClick={() => setSelectedVariantIdx(idx)}
                  >
                    {v.label || v.name} — {formatCurrencyLocalized(v.price, locale)}
                  </button>
                ))}
              </div>
              <input className="ed-input" placeholder={locale === 'ar' ? 'ملاحظات خاصة (اختياري)' : 'Notes'} value={productNote} onChange={(e) => setProductNote(e.target.value)} />
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong>{locale === 'ar' ? 'الكمية' : 'Qty'}</strong>
                <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
                  <button type="button" className="ed-btn-outline" onClick={() => setProductQty((q) => Math.max(1, q - 1))}>-</button>
                  <strong>{productQty}</strong>
                  <button type="button" className="ed-btn-outline" onClick={() => setProductQty((q) => q + 1)}>+</button>
                </div>
              </div>
              <button
                type="button"
                className="ed-btn-red"
                onClick={() =>
                  addItemToCart(variantProduct, variantProduct.variants[selectedVariantIdx], productQty, productNote.trim())
                }
              >
                {locale === 'ar' ? 'إضافة إلى الحقيبة' : 'Add to Bag'} ·{' '}
                {formatCurrencyLocalized(
                  Number(variantProduct.variants[selectedVariantIdx]?.price || variantProduct.price) * productQty,
                  locale
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== 6. FLOATING LUXURY BLACK PILL DOCK ==================== */}
      <div className="ed-dock-wrap">
        <nav className="ed-dock" aria-label="Primary Navigation">
          <button type="button" className={`ed-dock-btn ${activeView === 'home' ? 'is-active' : ''}`} onClick={() => setActiveView('home')}>
            {locale === 'ar' ? 'السوق' : 'Market'}
          </button>
          <button type="button" className={`ed-dock-btn ${activeView === 'services' ? 'is-active' : ''}`} onClick={() => setActiveView('services')}>
            {locale === 'ar' ? 'الخدمات' : 'Services'}
          </button>
          <button type="button" className={`ed-dock-btn ${activeView === 'orders' ? 'is-active' : ''}`} onClick={() => setActiveView('orders')}>
            {locale === 'ar' ? 'طلباتي' : 'Orders'}
          </button>
          <button type="button" className={`ed-dock-btn ${activeView === 'account' ? 'is-active' : ''}`} onClick={() => setActiveView('account')}>
            {locale === 'ar' ? 'حسابي' : 'Account'}
          </button>
          <button
            type="button"
            className={`ed-dock-btn ${totalCartQty > 0 ? 'ed-dock-cart' : activeView === 'cart' ? 'is-active' : ''}`}
            onClick={() => setActiveView('cart')}
          >
            {locale === 'ar' ? 'الحقيبة' : 'Bag'} {totalCartQty > 0 ? `(${totalCartQty})` : ''}
          </button>
        </nav>
      </div>
    </div>
  );
}
