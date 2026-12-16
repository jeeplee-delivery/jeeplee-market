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

type BottomTab = 'home' | 'services' | 'cart' | 'orders' | 'account';
type StoreFilter = 'all' | 'open' | 'favorites';

export default function JeepLeeMarketApp() {
  const [locale, setLocale] = useState<Locale>('ar');
  const [activeTab, setActiveTab] = useState<BottomTab>('home');

  // Core live catalog from Supabase
  const [sections, setSections] = useState<MarketSection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [banners, setBanners] = useState<AdBannerItem[]>(DEFAULT_AD_BANNERS);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // Discovery filters
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [storeFilter, setStoreFilter] = useState<StoreFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [favorites, setFavorites] = useState<string[]>([]);

  // Active store & product details sheet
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

  // User, Auth, Addresses, Orders & Plus+
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  // Auth form
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // New Address form
  const [newAddrLabel, setNewAddrLabel] = useState('المنزل');
  const [newAddrText, setNewAddrText] = useState('');

  // Plus+ membership
  const [plusCodeInput, setPlusCodeInput] = useState('');
  const [plusMember, setPlusMember] = useState<{
    name: string;
    code: string;
    balance: number;
    expiresAt: string;
  } | null>(null);
  const [plusChecking, setPlusChecking] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  function showToast(text: string) {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3200);
  }

  // Restore saved locale, cart, favorites, Plus+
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

  // Load initial catalog from Supabase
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
      if (adRes.data && adRes.data.length > 0) {
        setBanners(adRes.data as AdBannerItem[]);
      }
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

  // Auth listener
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

  // Realtime order status updates
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`jm-orders-${userId}`)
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

  // Escape key closes open sheets
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (variantProduct) setVariantProduct(null);
      else if (activeStore) setActiveStore(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [variantProduct, activeStore]);

  // Computed stores list
  const filteredStores = useMemo(() => {
    let list = searchStores(stores, searchQuery, selectedSection);
    if (storeFilter === 'open') list = list.filter((s) => s.is_open);
    if (storeFilter === 'favorites') list = list.filter((s) => favorites.includes(s.id));
    return list;
  }, [stores, searchQuery, selectedSection, storeFilter, favorites]);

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
      showToast(locale === 'ar' ? 'هذا المتجر مغلق حالياً' : 'This store is currently closed');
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
      showToast(guard.reason || 'لا يمكن خلط متاجر مختلفة في نفس السلة');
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
    showToast(locale === 'ar' ? `تمت إضافة ${prod.name} إلى السلة` : `Added ${prod.name} to cart`);
  }

  function updateCartQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((item) => (item.key === key ? { ...item, qty: item.qty + delta } : item))
        .filter((item) => item.qty > 0)
    );
  }

  function captureGps() {
    if (!navigator.geolocation) {
      showToast(locale === 'ar' ? 'المتصفح لا يدعم تحديد الموقع' : 'Geolocation unavailable');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCheckoutGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        showToast(locale === 'ar' ? 'تم تحديد موقعك بدقة' : 'Location captured');
      },
      () => showToast(locale === 'ar' ? 'تعذر الوصول إلى GPS' : 'Could not access GPS')
    );
  }

  async function submitCheckout(e: React.FormEvent) {
    e.preventDefault();
    if (submittingOrder) return;
    if (cart.length === 0) return;
    if (!checkoutName.trim() || !checkoutPhone.trim()) {
      showToast(locale === 'ar' ? 'يرجى إدخال الاسم ورقم الجوال' : 'Enter name and phone');
      return;
    }
    if (!selectedZone) {
      showToast(locale === 'ar' ? 'يرجى اختيار منطقة التوصيل' : 'Select delivery zone');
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
        const itemsPayload = cart.map((item) => ({
          order_id: ordData.id,
          store_id: item.storeId,
          store_name: item.storeName,
          product_id: item.productId,
          product_name: item.name,
          variant_label: item.variantLabel,
          unit_price: item.unitPrice,
          qty: item.qty,
          line_total: item.unitPrice * item.qty,
        }));
        await supabase.from('order_items').insert(itemsPayload);
        if (userId) loadUserData(userId);
      }

      const paymentLabel =
        checkoutPayment === 'plus'
          ? '👑 رصيد جيب لي بلس+'
          : checkoutPayment === 'deposit'
          ? '🏦 إيداع بنكي / محفظة'
          : '💵 كاش عند الاستلام';

      const itemsLines = cart
        .map(
          (i, idx) =>
            `${idx + 1}. [${i.storeName}] ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ''} × ${i.qty} = ${formatNumber(i.unitPrice * i.qty)} ريال`
        )
        .join('\n');

      const gpsLine = checkoutGps
        ? `\n📍 رابط الموقع: https://maps.google.com/?q=${checkoutGps.lat},${checkoutGps.lng}`
        : '';

      const msg = [
        `🚀 *طلب جديد — جيب لي ماركت*`,
        `🆔 رقم الطلب: *${orderRef}*`,
        `👤 الاسم: ${checkoutName.trim()}`,
        `📱 الجوال: ${checkoutPhone.trim()}`,
        `📍 المنطقة: ${selectedZone.name} (${formatNumber(cartTotals.deliveryFee)} ريال)`,
        `🏠 العنوان: ${checkoutAddress.trim() || 'غير محدد'}${gpsLine}`,
        `💳 الدفع: ${paymentLabel}`,
        checkoutNotes.trim() ? `📝 ملاحظات: ${checkoutNotes.trim()}` : '',
        `\n🛒 *المنتجات:*\n${itemsLines}`,
        `\n💰 المجموع: ${formatNumber(cartTotals.subtotal)} ريال`,
        `🛵 التوصيل: ${formatNumber(cartTotals.deliveryFee)} ريال`,
        `✅ *الإجمالي النهائي: ${formatNumber(cartTotals.finalTotal)} ريال*`,
      ]
        .filter(Boolean)
        .join('\n');

      openWhatsApp(SITE_DEFAULTS.whatsappOrders, msg);
      setCart([]);
      setCheckoutNotes('');
      setActiveTab('orders');
      showToast(locale === 'ar' ? `تم تسجيل الطلب ${orderRef}` : `Order ${orderRef} placed`);
    } catch {
      showToast(locale === 'ar' ? 'حدث خطأ أثناء إرسال الطلب' : 'Failed to place order');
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
        showToast(locale === 'ar' ? 'تم تفعيل عضوية جيب لي بلس+ بنجاح' : 'JeepLee Plus+ activated');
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
        showToast(locale === 'ar' ? 'تم تفعيل عضوية جيب لي بلس+ بنجاح' : 'JeepLee Plus+ activated');
        return;
      }
      showToast(locale === 'ar' ? 'كود الاشتراك غير صحيح' : 'Invalid Plus+ code');
    } catch {
      showToast(locale === 'ar' ? 'تعذر التحقق حالياً' : 'Verification failed');
    } finally {
      setPlusChecking(false);
    }
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!isValidEmail(authEmail)) {
      showToast(locale === 'ar' ? 'البريد الإلكتروني غير صالح' : 'Invalid email');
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
        else showToast(locale === 'ar' ? 'مرحباً بعودتك' : 'Welcome back');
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
          showToast(locale === 'ar' ? 'تم إنشاء حسابك بنجاح' : 'Account created');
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

  return (
    <div className="jm-app">
      {/* Toasts */}
      <div className="jm-toast-wrap" aria-live="polite">
        {toasts.map((item) => (
          <div key={item.id} className="jm-toast">
            {item.text}
          </div>
        ))}
      </div>

      {/* Signature Red Curved Commerce Header */}
      <header className="jm-header">
        <div className="jm-container">
          <div className="jm-header-top">
            <button type="button" className="jm-brand" onClick={() => setActiveTab('home')}>
              <span className="jm-logo-box">
                <img src="/assets/logo-main.webp" alt="JeepLee Market" />
              </span>
              <div>
                <div className="jm-brand-title">{t(locale, 'brandShort')}</div>
                <div className="jm-location-btn">
                  <span>{t(locale, 'tagline')}</span>
                </div>
              </div>
            </button>

            <div className="jm-header-actions">
              <Link href="/track" className="jm-icon-btn">
                {locale === 'ar' ? 'تتبع' : 'Track'}
              </Link>
              <button type="button" className="jm-icon-btn" onClick={toggleLocale}>
                {locale === 'ar' ? 'EN' : 'عربي'}
              </button>
            </div>
          </div>

          <div className="jm-search-wrap">
            <div className="jm-search-input-box">
              <input
                type="search"
                className="jm-search-input"
                aria-label={t(locale, 'searchPlaceholder')}
                placeholder={t(locale, 'searchPlaceholder')}
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeTab !== 'home') setActiveTab('home');
                }}
              />
            </div>

            {zones.length > 0 && (
              <select
                aria-label={locale === 'ar' ? 'منطقة التوصيل' : 'Delivery zone'}
                className="jm-zone-select"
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
          </div>
        </div>
      </header>

      <main className="jm-container">
        {/* ==================== TAB 1: MARKETPLACE HOME ==================== */}
        {activeTab === 'home' && (
          <>
            {/* Promotional Banners */}
            <section className="jm-section" aria-label="Promotions">
              <div className="jm-section-head">
                <h2 className="jm-section-title">
                  {locale === 'ar' ? 'عروض مختارة لك' : 'Special For You'}
                </h2>
                <span className="jm-section-meta">
                  {selectedZone
                    ? `${selectedZone.name} · ${formatCurrencyLocalized(deliveryFee, locale)}`
                    : ''}
                </span>
              </div>
              <div className="jm-banners-track">
                {banners.map((b) => {
                  const img = resolveBannerImage(b);
                  return (
                    <div
                      key={b.id}
                      className="jm-banner-card"
                      onClick={() => {
                        if (b.action_url?.startsWith('http')) {
                          window.open(b.action_url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                    >
                      {img ? (
                        <img src={img} alt={b.title} loading="lazy" />
                      ) : (
                        <div style={{ padding: 18 }}>
                          <strong>{b.title}</strong>
                          <p style={{ fontSize: '0.84rem', color: '#52525B', marginTop: 4 }}>{b.description}</p>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Dynamic Service & Market Categories */}
            <section className="jm-section" aria-label="Categories">
              <div className="jm-section-head">
                <h2 className="jm-section-title">{locale === 'ar' ? 'أقسام السوق' : 'Categories'}</h2>
              </div>
              <div className="jm-cat-rail">
                <button
                  type="button"
                  className={`jm-cat-item ${selectedSection === 'all' ? 'is-active' : ''}`}
                  onClick={() => setSelectedSection('all')}
                >
                  <span className="jm-cat-circle">🛍️</span>
                  <span className="jm-cat-label">{locale === 'ar' ? 'الكل' : 'All'}</span>
                </button>
                {sections.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    className={`jm-cat-item ${selectedSection === sec.id ? 'is-active' : ''}`}
                    onClick={() => setSelectedSection(sec.id)}
                  >
                    <span className="jm-cat-circle">{sec.icon || '🏪'}</span>
                    <span className="jm-cat-label">{sec.name}</span>
                  </button>
                ))}
              </div>
            </section>

            {/* Stores Grid */}
            <section className="jm-section" aria-label="Stores">
              <div className="jm-section-head">
                <h2 className="jm-section-title">
                  {locale === 'ar' ? 'المتاجر والمطاعم' : 'Featured Stores'}
                </h2>
                <span className="jm-section-meta">
                  {filteredStores.length} {locale === 'ar' ? 'متجر' : 'stores'}
                </span>
              </div>

              <div className="jm-pills-row">
                <button
                  type="button"
                  className={`jm-pill ${storeFilter === 'all' ? 'is-active' : ''}`}
                  onClick={() => setStoreFilter('all')}
                >
                  {locale === 'ar' ? 'الكل' : 'All'}
                </button>
                <button
                  type="button"
                  className={`jm-pill ${storeFilter === 'open' ? 'is-active' : ''}`}
                  onClick={() => setStoreFilter('open')}
                >
                  {locale === 'ar' ? 'مفتوح الآن' : 'Open Now'}
                </button>
                <button
                  type="button"
                  className={`jm-pill ${storeFilter === 'favorites' ? 'is-active' : ''}`}
                  onClick={() => setStoreFilter('favorites')}
                >
                  {locale === 'ar' ? `المفضلة (${favorites.length})` : `Favorites (${favorites.length})`}
                </button>
              </div>

              {loadingCatalog ? (
                <div className="jm-card">{t(locale, 'loading')}</div>
              ) : filteredStores.length === 0 ? (
                <div className="jm-card">
                  {locale === 'ar'
                    ? 'لا توجد متاجر مطابقة لبحثك حالياً.'
                    : 'No stores match your current filter.'}
                </div>
              ) : (
                <div className="jm-stores-grid">
                  {filteredStores.map((store) => {
                    const isFav = favorites.includes(store.id);
                    return (
                      <article key={store.id} className="jm-store-card">
                        <div className="jm-store-top">
                          <img
                            src={resolveStoreLogo(store)}
                            alt={store.name}
                            className="jm-store-logo"
                            loading="lazy"
                          />
                          <div className="jm-store-info">
                            <h3 className="jm-store-name">{store.name}</h3>
                            <div className="jm-store-cat">{store.category_label}</div>
                            <div className="jm-store-meta">
                              <span
                                className={`jm-badge ${store.is_open ? 'jm-badge-open' : 'jm-badge-closed'}`}
                              >
                                {store.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                              </span>
                              {store.delivery_time && (
                                <span className="jm-badge jm-badge-muted">{store.delivery_time}</span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="Favorite"
                            className={`jm-fav-btn ${isFav ? 'is-fav' : ''}`}
                            onClick={() => toggleFavorite(store.id)}
                          >
                            {isFav ? '♥' : '♡'}
                          </button>
                        </div>

                        <button
                          type="button"
                          className={`jm-store-cta ${store.is_open ? 'is-open' : ''}`}
                          onClick={() => openStore(store)}
                        >
                          {store.is_open
                            ? locale === 'ar' ? 'تصفح المنتجات والطلب' : 'Browse & Order'
                            : locale === 'ar' ? 'عرض القائمة (مغلق حالياً)' : 'View Menu (Closed)'}
                        </button>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Quiet Luxury JeepLee Plus+ Card */}
            <section className="jm-section" id="jeepleePlusSection">
              <div className="jm-plus-card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <div>
                    <h3 style={{ fontSize: '1rem', fontWeight: 800 }}>
                      {locale === 'ar' ? 'عضوية جيب لي بلس+' : 'JeepLee Plus+ Membership'}
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: '#6B7280' }}>
                      {locale === 'ar'
                        ? 'فعّل كود اشتراكك للاستفادة من رصيدك وخصومات التوصيل'
                        : 'Activate your Plus+ code to use your balance and delivery perks'}
                    </p>
                  </div>
                  <span className="jm-badge jm-badge-closed">PLUS+</span>
                </div>

                {plusMember ? (
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
                    <div>
                      <strong>{plusMember.name}</strong> ({plusMember.code})
                      <div style={{ fontSize: '0.85rem', color: '#D90429', fontWeight: 800 }}>
                        {locale === 'ar' ? 'الرصيد:' : 'Balance:'}{' '}
                        {formatCurrencyLocalized(plusMember.balance, locale)}
                      </div>
                    </div>
                    <button
                      type="button"
                      className="jm-btn-secondary"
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
                  <form onSubmit={verifyPlusCode} className="jm-plus-row">
                    <input
                      className="jm-input"
                      style={{ flex: '1 1 180px' }}
                      placeholder={locale === 'ar' ? 'أدخل كود جيب لي بلس+' : 'Enter Plus+ code'}
                      value={plusCodeInput}
                      onChange={(e) => setPlusCodeInput(e.target.value)}
                    />
                    <button type="submit" className="jm-btn-primary" style={{ width: 'auto' }} disabled={plusChecking}>
                      {plusChecking ? '...' : locale === 'ar' ? 'تفعيل' : 'Activate'}
                    </button>
                  </form>
                )}
              </div>
            </section>
          </>
        )}

        {/* ==================== TAB 2: SERVICES & CONCIERGE ==================== */}
        {activeTab === 'services' && (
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

        {/* ==================== TAB 3: CART & CHECKOUT ==================== */}
        {activeTab === 'cart' && (
          <section className="jm-section">
            <div className="jm-section-head">
              <h2 className="jm-section-title">{locale === 'ar' ? 'سلة التسوق وإتمام الطلب' : 'Cart & Checkout'}</h2>
              {cart.length > 0 && (
                <button type="button" className="jm-btn-secondary" onClick={() => setCart([])}>
                  {locale === 'ar' ? 'إفراغ السلة' : 'Clear Cart'}
                </button>
              )}
            </div>

            {cart.length === 0 ? (
              <div className="jm-card" style={{ textAlign: 'center', padding: 28 }}>
                <p style={{ color: '#6B7280', marginBottom: 14 }}>
                  {locale === 'ar' ? 'سلتك فارغة حالياً. ابدأ باكتشاف المتاجر والمنتجات.' : 'Your cart is empty.'}
                </p>
                <button type="button" className="jm-btn-primary" onClick={() => setActiveTab('home')}>
                  {locale === 'ar' ? 'تصفح السوق' : 'Browse Market'}
                </button>
              </div>
            ) : (
              <>
                <div className="jm-card">
                  {cart.map((item) => (
                    <div key={item.key} className="jm-product-row">
                      <div>
                        <strong>{item.name}</strong>
                        <div style={{ fontSize: '0.78rem', color: '#6B7280' }}>
                          {item.storeName} {item.variantLabel ? `· ${item.variantLabel}` : ''}
                        </div>
                        <div className="jm-product-price">
                          {formatCurrencyLocalized(item.unitPrice * item.qty, locale)}
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button type="button" className="jm-btn-secondary" onClick={() => updateCartQty(item.key, -1)}>
                          -
                        </button>
                        <strong>{item.qty}</strong>
                        <button type="button" className="jm-btn-secondary" onClick={() => updateCartQty(item.key, 1)}>
                          +
                        </button>
                      </div>
                    </div>
                  ))}

                  <div style={{ borderTop: '1px solid #E8EAEE', paddingTop: 12, marginTop: 10, display: 'grid', gap: 6, fontSize: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{locale === 'ar' ? 'المجموع الفرعي' : 'Subtotal'}</span>
                      <strong>{formatCurrencyLocalized(cartTotals.subtotal, locale)}</strong>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                      <span>{locale === 'ar' ? 'رسوم التوصيل' : 'Delivery Fee'}</span>
                      <strong>{formatCurrencyLocalized(cartTotals.deliveryFee, locale)}</strong>
                    </div>
                    {cartTotals.plusUsed > 0 && (
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#16A34A' }}>
                        <span>{locale === 'ar' ? 'خصم رصيد بلس+' : 'Plus+ Balance'}</span>
                        <strong>-{formatCurrencyLocalized(cartTotals.plusUsed, locale)}</strong>
                      </div>
                    )}
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.05rem', color: '#D90429', fontWeight: 800 }}>
                      <span>{locale === 'ar' ? 'الإجمالي النهائي' : 'Total'}</span>
                      <span>{formatCurrencyLocalized(cartTotals.finalTotal, locale)}</span>
                    </div>
                  </div>
                </div>

                <form onSubmit={submitCheckout} className="jm-card" style={{ display: 'grid', gap: 10 }}>
                  <h3 style={{ fontSize: '0.98rem' }}>{locale === 'ar' ? 'بيانات التوصيل والدفع' : 'Delivery & Payment'}</h3>

                  {addresses.length > 0 && (
                    <select
                      className="jm-select"
                      defaultValue=""
                      onChange={(e) => {
                        const found = addresses.find((a) => a.id === e.target.value);
                        if (found) {
                          setCheckoutAddress(found.address_text);
                          if (found.zone_id) setSelectedZoneId(found.zone_id);
                        }
                      }}
                    >
                      <option value="">{locale === 'ar' ? 'اختر من عناوينك المحفوظة' : 'Select saved address'}</option>
                      {addresses.map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.label}: {a.address_text}
                        </option>
                      ))}
                    </select>
                  )}

                  <input
                    className="jm-input"
                    placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full name'}
                    value={checkoutName}
                    onChange={(e) => setCheckoutName(e.target.value)}
                    required
                  />
                  <input
                    className="jm-input"
                    type="tel"
                    placeholder={locale === 'ar' ? 'رقم الجوال' : 'Phone'}
                    value={checkoutPhone}
                    onChange={(e) => setCheckoutPhone(e.target.value)}
                    required
                  />
                  <select
                    className="jm-select"
                    value={selectedZone?.id || ''}
                    onChange={(e) => setSelectedZoneId(e.target.value)}
                    required
                  >
                    {zones.map((z) => (
                      <option key={z.id} value={z.id}>
                        {z.name} — {formatCurrencyLocalized(z.delivery_fee, locale)}
                      </option>
                    ))}
                  </select>

                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className="jm-input"
                      placeholder={locale === 'ar' ? 'العنوان التفصيلي وأقرب معلم' : 'Address & landmark'}
                      value={checkoutAddress}
                      onChange={(e) => setCheckoutAddress(e.target.value)}
                    />
                    <button type="button" className="jm-btn-secondary" onClick={captureGps}>
                      GPS
                    </button>
                  </div>

                  <select
                    className="jm-select"
                    value={checkoutPayment}
                    onChange={(e) => setCheckoutPayment(e.target.value as 'cash' | 'deposit' | 'plus')}
                  >
                    <option value="cash">{locale === 'ar' ? 'كاش عند الاستلام' : 'Cash on Delivery'}</option>
                    <option value="deposit">{locale === 'ar' ? 'إيداع بنكي / محفظة إلكترونية' : 'Bank / Wallet Transfer'}</option>
                    {plusMember && (
                      <option value="plus">{locale === 'ar' ? 'رصيد جيب لي بلس+' : 'JeepLee Plus+ Balance'}</option>
                    )}
                  </select>

                  <textarea
                    className="jm-textarea"
                    rows={2}
                    placeholder={locale === 'ar' ? 'ملاحظات للمتجر أو المندوب (اختياري)' : 'Order notes (optional)'}
                    value={checkoutNotes}
                    onChange={(e) => setCheckoutNotes(e.target.value)}
                  />

                  <button type="submit" className="jm-btn-primary" disabled={submittingOrder}>
                    {submittingOrder
                      ? locale === 'ar' ? 'جاري تأكيد الطلب...' : 'Confirming...'
                      : locale === 'ar' ? 'تأكيد وإرسال الطلب الآن' : 'Confirm Order'}
                  </button>
                </form>
              </>
            )}
          </section>
        )}

        {/* ==================== TAB 4: ORDERS & LIVE TRACKING ==================== */}
        {activeTab === 'orders' && (
          <section className="jm-section">
            <div className="jm-section-head">
              <h2 className="jm-section-title">{locale === 'ar' ? 'طلباتي وتتبع التوصيل' : 'My Orders'}</h2>
              <Link href="/track" className="jm-section-meta" style={{ textDecoration: 'none' }}>
                {locale === 'ar' ? 'تتبع برقم الطلب ←' : 'Track by Ref →'}
              </Link>
            </div>

            {!userId ? (
              <div className="jm-card">
                <p style={{ color: '#6B7280', marginBottom: 12 }}>
                  {locale === 'ar' ? 'سجّل الدخول لمشاهدة سجل طلباتك والتحديثات المباشرة.' : 'Sign in to view your orders.'}
                </p>
                <button type="button" className="jm-btn-primary" onClick={() => setActiveTab('account')}>
                  {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                </button>
              </div>
            ) : orders.length === 0 ? (
              <div className="jm-card">{t(locale, 'noData')}</div>
            ) : (
              orders.map((ord) => (
                <article key={ord.id} className="jm-card">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong>{ord.order_ref}</strong>
                    <span className={`jm-badge ${ord.status === 'delivered' ? 'jm-badge-open' : 'jm-badge-closed'}`}>
                      {translateOrderStatusLocalized(ord.status, locale)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.84rem', color: '#6B7280', marginTop: 6 }}>
                    {ord.zone_name} · {ord.address_text || '-'}
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 10 }}>
                    <strong style={{ color: '#D90429' }}>{formatCurrencyLocalized(ord.total, locale)}</strong>
                    <Link href="/track" className="jm-btn-secondary" style={{ textDecoration: 'none' }}>
                      {locale === 'ar' ? 'التتبع المباشر' : 'Live Track'}
                    </Link>
                  </div>
                </article>
              ))
            )}
          </section>
        )}

        {/* ==================== TAB 5: ACCOUNT & PORTALS ==================== */}
        {activeTab === 'account' && (
          <section className="jm-section">
            <h2 className="jm-section-title" style={{ marginBottom: 12 }}>
              {locale === 'ar' ? 'حسابي' : 'My Account'}
            </h2>

            {!userId ? (
              <form onSubmit={handleAuth} className="jm-card" style={{ display: 'grid', gap: 10 }}>
                <div className="jm-pills-row">
                  <button
                    type="button"
                    className={`jm-pill ${authMode === 'login' ? 'is-active' : ''}`}
                    onClick={() => setAuthMode('login')}
                  >
                    {locale === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
                  </button>
                  <button
                    type="button"
                    className={`jm-pill ${authMode === 'signup' ? 'is-active' : ''}`}
                    onClick={() => setAuthMode('signup')}
                  >
                    {locale === 'ar' ? 'إنشاء حساب جديد' : 'Create Account'}
                  </button>
                </div>

                {authMode === 'signup' && (
                  <>
                    <input
                      className="jm-input"
                      placeholder={locale === 'ar' ? 'الاسم الكامل' : 'Full name'}
                      value={authName}
                      onChange={(e) => setAuthName(e.target.value)}
                      required
                    />
                    <input
                      className="jm-input"
                      type="tel"
                      placeholder={locale === 'ar' ? 'رقم الجوال' : 'Phone'}
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                    />
                  </>
                )}

                <input
                  className="jm-input"
                  type="email"
                  placeholder={locale === 'ar' ? 'البريد الإلكتروني' : 'Email'}
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                  required
                />
                <input
                  className="jm-input"
                  type="password"
                  placeholder={locale === 'ar' ? 'كلمة المرور' : 'Password'}
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                  required
                />
                <button type="submit" className="jm-btn-primary" disabled={authBusy}>
                  {authBusy
                    ? '...'
                    : authMode === 'login'
                    ? locale === 'ar' ? 'دخول' : 'Sign In'
                    : locale === 'ar' ? 'إنشاء الحساب' : 'Sign Up'}
                </button>
              </form>
            ) : (
              <>
                <div className="jm-card">
                  <strong>{profile?.full_name || 'عميل جيب لي'}</strong>
                  <div style={{ fontSize: '0.84rem', color: '#6B7280', marginTop: 4 }}>
                    {userEmail} · {profile?.phone || '-'}
                  </div>

                  {/* Role-Based Portals */}
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 14 }}>
                    <Link href="/track" className="jm-btn-secondary" style={{ textDecoration: 'none' }}>
                      {t(locale, 'trackOrder')}
                    </Link>
                    {profile && canAccessPortal(profile.role, 'courier') && (
                      <Link href="/courier" className="jm-btn-secondary" style={{ textDecoration: 'none' }}>
                        {t(locale, 'courierPortal')}
                      </Link>
                    )}
                    {profile && canAccessPortal(profile.role, 'store') && (
                      <Link href="/store-portal" className="jm-btn-secondary" style={{ textDecoration: 'none' }}>
                        {t(locale, 'storePortal')}
                      </Link>
                    )}
                    {profile && canAccessPortal(profile.role, 'admin') && (
                      <Link href="/admin" className="jm-btn-secondary" style={{ textDecoration: 'none' }}>
                        {t(locale, 'adminPortal')}
                      </Link>
                    )}
                  </div>
                </div>

                {/* Saved Addresses */}
                <div className="jm-card">
                  <h3 style={{ fontSize: '0.95rem', marginBottom: 10 }}>
                    {locale === 'ar' ? 'عناويني المحفوظة' : 'Saved Addresses'}
                  </h3>
                  {addresses.map((addr) => (
                    <div
                      key={addr.id}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        padding: '8px 0',
                        borderBottom: '1px solid #ECEEF2',
                      }}
                    >
                      <span>
                        <strong>{addr.label}:</strong> {addr.address_text}
                      </span>
                      <button
                        type="button"
                        className="jm-btn-secondary"
                        onClick={async () => {
                          await supabase.from('addresses').delete().eq('id', addr.id);
                          loadUserData(userId);
                        }}
                      >
                        {locale === 'ar' ? 'حذف' : 'Delete'}
                      </button>
                    </div>
                  ))}
                  <form onSubmit={saveNewAddress} style={{ display: 'grid', gap: 8, marginTop: 12 }}>
                    <input
                      className="jm-input"
                      placeholder={locale === 'ar' ? 'تسمية العنوان (المنزل / العمل)' : 'Label'}
                      value={newAddrLabel}
                      onChange={(e) => setNewAddrLabel(e.target.value)}
                    />
                    <input
                      className="jm-input"
                      placeholder={locale === 'ar' ? 'تفاصيل العنوان وأقرب معلم' : 'Address details'}
                      value={newAddrText}
                      onChange={(e) => setNewAddrText(e.target.value)}
                      required
                    />
                    <button type="submit" className="jm-btn-primary">
                      {locale === 'ar' ? '+ حفظ عنوان جديد' : '+ Save Address'}
                    </button>
                  </form>
                </div>

                <button
                  type="button"
                  className="jm-btn-secondary"
                  style={{ width: '100%', color: '#D90429' }}
                  onClick={async () => {
                    await supabase.auth.signOut();
                    showToast(locale === 'ar' ? 'تم تسجيل الخروج' : 'Signed out');
                  }}
                >
                  {locale === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}
                </button>
              </>
            )}
          </section>
        )}
      </main>

      {/* ==================== STORE MENU BOTTOM SHEET ==================== */}
      {activeStore && (
        <div className="jm-overlay" role="dialog" aria-modal="true" onClick={() => setActiveStore(null)}>
          <div className="jm-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="jm-sheet-head">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <img
                  src={resolveStoreLogo(activeStore)}
                  alt={activeStore.name}
                  style={{ width: 44, height: 44, borderRadius: 12, objectFit: 'cover', border: '1px solid #E8EAEE' }}
                />
                <div>
                  <h2 style={{ fontSize: '1rem', fontWeight: 800 }}>{activeStore.name}</h2>
                  <span className={`jm-badge ${activeStore.is_open ? 'jm-badge-open' : 'jm-badge-closed'}`}>
                    {activeStore.is_open ? t(locale, 'openNow') : t(locale, 'closedNow')}
                  </span>
                </div>
              </div>
              <button type="button" className="jm-btn-secondary" onClick={() => setActiveStore(null)}>
                ✕
              </button>
            </div>

            <div className="jm-sheet-body">
              <input
                type="search"
                className="jm-input"
                style={{ marginBottom: 12 }}
                placeholder={locale === 'ar' ? 'ابحث داخل المتجر...' : 'Search inside store...'}
                value={inStoreSearch}
                onChange={(e) => setInStoreSearch(e.target.value)}
              />

              <div className="jm-pills-row">
                {productCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`jm-pill ${menuCategory === cat ? 'is-active' : ''}`}
                    onClick={() => setMenuCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {loadingProducts ? (
                <p>{t(locale, 'loading')}</p>
              ) : visibleProducts.length === 0 ? (
                <p style={{ color: '#6B7280' }}>{t(locale, 'noData')}</p>
              ) : (
                visibleProducts.map((prod) => {
                  const hasVariants = Array.isArray(prod.variants) && prod.variants.length > 0;
                  return (
                    <div key={prod.id} className="jm-product-row">
                      <div style={{ flex: 1 }}>
                        <strong style={{ fontSize: '0.94rem' }}>{prod.name}</strong>
                        {prod.description && (
                          <p style={{ fontSize: '0.78rem', color: '#6B7280', marginTop: 2 }}>{prod.description}</p>
                        )}
                        <div className="jm-product-price">
                          {hasVariants
                            ? `${locale === 'ar' ? 'ابتداءً من' : 'From'} ${formatCurrencyLocalized(
                                Math.min(...prod.variants.map((v) => Number(v.price))),
                                locale
                              )}`
                            : formatCurrencyLocalized(Number(prod.discount_price || prod.price), locale)}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="jm-add-btn"
                        aria-label={`Add ${prod.name}`}
                        onClick={() =>
                          hasVariants ? openProductDetail(prod) : addItemToCart(prod, undefined, 1)
                        }
                      >
                        +
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== PRODUCT DETAILS / VARIANT SHEET ==================== */}
      {variantProduct && (
        <div className="jm-overlay" role="dialog" aria-modal="true" onClick={() => setVariantProduct(null)}>
          <div className="jm-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="jm-sheet-head">
              <h2 style={{ fontSize: '1rem', fontWeight: 800 }}>{variantProduct.name}</h2>
              <button type="button" className="jm-btn-secondary" onClick={() => setVariantProduct(null)}>
                ✕
              </button>
            </div>
            <div className="jm-sheet-body" style={{ display: 'grid', gap: 14 }}>
              {variantProduct.description && (
                <p style={{ fontSize: '0.86rem', color: '#52525B' }}>{variantProduct.description}</p>
              )}

              <div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, marginBottom: 8 }}>
                  {locale === 'ar' ? 'اختر الحجم / الخيار' : 'Select Option'}
                </div>
                <div className="jm-pills-row">
                  {variantProduct.variants.map((v, idx) => (
                    <button
                      key={idx}
                      type="button"
                      className={`jm-pill ${selectedVariantIdx === idx ? 'is-active' : ''}`}
                      onClick={() => setSelectedVariantIdx(idx)}
                    >
                      {v.label || v.name} — {formatCurrencyLocalized(v.price, locale)}
                    </button>
                  ))}
                </div>
              </div>

              <input
                className="jm-input"
                placeholder={locale === 'ar' ? 'ملاحظات خاصة على المنتج (اختياري)' : 'Special instructions'}
                value={productNote}
                onChange={(e) => setProductNote(e.target.value)}
              />

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontWeight: 700 }}>{locale === 'ar' ? 'الكمية' : 'Quantity'}</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <button
                    type="button"
                    className="jm-btn-secondary"
                    onClick={() => setProductQty((q) => Math.max(1, q - 1))}
                  >
                    -
                  </button>
                  <strong>{productQty}</strong>
                  <button
                    type="button"
                    className="jm-btn-secondary"
                    onClick={() => setProductQty((q) => q + 1)}
                  >
                    +
                  </button>
                </div>
              </div>

              <button
                type="button"
                className="jm-btn-primary"
                onClick={() =>
                  addItemToCart(
                    variantProduct,
                    variantProduct.variants[selectedVariantIdx],
                    productQty,
                    productNote.trim()
                  )
                }
              >
                {locale === 'ar' ? 'أضف إلى السلة' : 'Add to Cart'} ·{' '}
                {formatCurrencyLocalized(
                  Number(variantProduct.variants[selectedVariantIdx]?.price || variantProduct.price) * productQty,
                  locale
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== FLOATING CART BAR ==================== */}
      {totalCartQty > 0 && activeTab !== 'cart' && (
        <button type="button" className="jm-floating-cart" onClick={() => setActiveTab('cart')}>
          <span>
            🛒 {totalCartQty} {locale === 'ar' ? 'منتج في السلة' : 'items in cart'}
          </span>
          <span>{formatCurrencyLocalized(cartTotals.subtotal, locale)}</span>
        </button>
      )}

      {/* ==================== BOTTOM NAVIGATION ==================== */}
      <nav className="jm-bottom-nav" aria-label="Bottom Navigation">
        <button
          type="button"
          className={`jm-nav-btn ${activeTab === 'home' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('home')}
        >
          <span>🏠</span>
          <span>{t(locale, 'home')}</span>
        </button>
        <button
          type="button"
          className={`jm-nav-btn ${activeTab === 'services' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('services')}
        >
          <span>📦</span>
          <span>{locale === 'ar' ? 'الخدمات' : 'Services'}</span>
        </button>
        <button
          type="button"
          className={`jm-nav-btn ${activeTab === 'cart' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('cart')}
        >
          {totalCartQty > 0 && <span className="jm-nav-badge">{totalCartQty}</span>}
          <span>🛒</span>
          <span>{locale === 'ar' ? 'السلة' : 'Cart'}</span>
        </button>
        <button
          type="button"
          className={`jm-nav-btn ${activeTab === 'orders' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('orders')}
        >
          <span>🧾</span>
          <span>{t(locale, 'orders')}</span>
        </button>
        <button
          type="button"
          className={`jm-nav-btn ${activeTab === 'account' ? 'is-active' : ''}`}
          onClick={() => setActiveTab('account')}
        >
          <span>👤</span>
          <span>{t(locale, 'account')}</span>
        </button>
      </nav>
    </div>
  );
}
