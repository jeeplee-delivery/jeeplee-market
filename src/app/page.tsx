'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  AdBannerItem,
  DEFAULT_AD_BANNERS,
  SITE_DEFAULTS,
  resolveBannerImage,
  resolveStoreLogo,
} from '../lib/defaults';

type TabKey = 'restaurants' | 'special' | 'finance' | 'account';

interface MarketSection {
  id: string;
  name: string;
  icon: string;
  sort_order: number;
}

interface Zone {
  id: string;
  name: string;
  delivery_fee: number;
  sort_order: number;
}

interface Store {
  id: string;
  section_id: string;
  name: string;
  category_label: string;
  delivery_time: string;
  description: string;
  logo_url: string | null;
  whatsapp_phone: string | null;
  is_open: boolean;
  sort_order: number;
}

interface ProductVariant {
  label?: string;
  name?: string;
  price: number;
}

interface Product {
  id: string;
  store_id: string;
  name: string;
  category_tab: string;
  description: string;
  price: number;
  variants: ProductVariant[];
  image_url: string | null;
  is_available: boolean;
  sort_order: number;
}

interface CartItem {
  key: string;
  storeId: string;
  storeName: string;
  productId: string;
  name: string;
  variantLabel: string;
  unitPrice: number;
  qty: number;
}

interface UserProfile {
  id: string;
  full_name: string;
  phone: string | null;
  role: string;
  default_zone_id: string | null;
  plus_code: string | null;
  plus_balance: number;
  plus_expires_at: string | null;
}

interface SavedAddress {
  id: string;
  label: string;
  zone_id: string | null;
  address_text: string;
  lat: number | null;
  lng: number | null;
}

interface OrderRecord {
  id: string;
  order_ref: string;
  zone_name: string;
  total: number;
  status: string;
  payment_method: string;
  created_at: string;
}

interface ToastItem {
  id: number;
  text: string;
}

function formatNumber(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function translateAuthError(msg: string): string {
  const lower = (msg || '').toLowerCase();
  if (lower.includes('anonymous sign-ins are disabled')) {
    return 'يرجى إدخال البريد الإلكتروني وكلمة المرور أولاً.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (lower.includes('email not confirmed')) {
    return 'الحساب بانتظار تأكيد البريد الإلكتروني. راجع بريدك أو عطّل خيار Confirm email في Supabase.';
  }
  if (lower.includes('user already registered')) {
    return 'هذا البريد الإلكتروني مسجل مسبقاً. جرّب تسجيل الدخول.';
  }
  if (lower.includes('password should be at least')) {
    return 'كلمة المرور يجب أن تكون 6 أحرف على الأقل.';
  }
  if (lower.includes('unable to validate email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  return msg || 'حدث خطأ أثناء الاتصال بالخادم.';
}

function translateOrderStatus(status: string): string {
  switch (status) {
    case 'pending': return 'قيد الانتظار';
    case 'confirmed': return 'تم التأكيد';
    case 'preparing': return 'جاري التجهيز';
    case 'on_the_way': return 'في الطريق إليك';
    case 'delivered': return 'تم التوصيل';
    case 'cancelled': return 'ملغي';
    default: return status;
  }
}

export default function JeepLeeApp() {
  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<TabKey>('restaurants');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(1);
  const [splashHiding, setSplashHiding] = useState(false);
  const [splashRemoved, setSplashRemoved] = useState(false);

  useEffect(() => {
    const t1 = setTimeout(() => setSplashHiding(true), 1350);
    const t2 = setTimeout(() => setSplashRemoved(true), 1850);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, []);

  // Catalog state from Supabase
  const [loadingData, setLoadingData] = useState(true);
  const [sections, setSections] = useState<MarketSection[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [stores, setStores] = useState<Store[]>([]);
  const [banners, setBanners] = useState<AdBannerItem[]>(DEFAULT_AD_BANNERS);
  const [adIndex, setAdIndex] = useState(0);

  // Filters
  const [selectedSection, setSelectedSection] = useState<string>('all');
  const [storeSearch, setStoreSearch] = useState('');

  // Store Menu & Variant Modals
  const [activeStore, setActiveStore] = useState<Store | null>(null);
  const [storeProducts, setStoreProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [menuCategory, setMenuCategory] = useState<string>('الكل');
  const [menuSearch, setMenuSearch] = useState('');
  const [variantProduct, setVariantProduct] = useState<Product | null>(null);

  // Cart & Checkout Modal
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutName, setCheckoutName] = useState('');
  const [checkoutPhone, setCheckoutPhone] = useState('');
  const [checkoutZoneId, setCheckoutZoneId] = useState('');
  const [checkoutPayment, setCheckoutPayment] = useState<'cash' | 'deposit' | 'plus'>('cash');
  const [checkoutAddress, setCheckoutAddress] = useState('');
  const [checkoutNotes, setCheckoutNotes] = useState('');
  const [checkoutGps, setCheckoutGps] = useState<{ lat: number; lng: number } | null>(null);
  const [submittingOrder, setSubmittingOrder] = useState(false);

  // Special Order state
  const [specialName, setSpecialName] = useState('');
  const [specialPhone, setSpecialPhone] = useState('');
  const [specialDetails, setSpecialDetails] = useState('');
  const [specialZoneId, setSpecialZoneId] = useState('');
  const [specialPayment, setSpecialPayment] = useState<'cash' | 'deposit' | 'plus'>('cash');
  const [specialAddress, setSpecialAddress] = useState('');
  const [specialGps, setSpecialGps] = useState<{ lat: number; lng: number } | null>(null);
  const [submittingSpecial, setSubmittingSpecial] = useState(false);

  // Finance Services state
  const [finName, setFinName] = useState('');
  const [finPhone, setFinPhone] = useState('');
  const [finService, setFinService] = useState('حوالة مالية محلية / دولية');
  const [finAmount, setFinAmount] = useState('');
  const [finLocation, setFinLocation] = useState('');
  const [finNotes, setFinNotes] = useState('');
  const [submittingFin, setSubmittingFin] = useState(false);

  // Modals
  const [aboutOpen, setAboutOpen] = useState(false);
  const [pricesOpen, setPricesOpen] = useState(false);
  const [pricesSearch, setPricesSearch] = useState('');
  const [guideModal, setGuideModal] = useState<{ title: string; url: string } | null>(null);

  // Plus+ Home Card State
  const [plusDetailsOpen, setPlusDetailsOpen] = useState(false);
  const [plusTab, setPlusTab] = useState<'why' | 'perks' | 'how'>('why');
  const [plusCodeInput, setPlusCodeInput] = useState('');
  const [plusError, setPlusError] = useState('');
  const [plusChecking, setPlusChecking] = useState(false);
  const [plusMember, setPlusMember] = useState<{
    name: string;
    code: string;
    balance: number;
    expiresAt: string;
  } | null>(null);

  // Auth & Account State
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string>('');
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [authFullName, setAuthFullName] = useState('');
  const [authPhone, setAuthPhone] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  // New Address State
  const [newAddrLabel, setNewAddrLabel] = useState('المنزل');
  const [newAddrZoneId, setNewAddrZoneId] = useState('');
  const [newAddrText, setNewAddrText] = useState('');

  function showToast(text: string) {
    const id = toastCounter.current++;
    setToasts((prev) => [...prev, { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3200);
  }

  // Load initial catalog from Supabase + restore saved cart & plus member
  useEffect(() => {
    try {
      const savedCart = localStorage.getItem('jeeplee_market_cart_v2');
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedPlus = localStorage.getItem('jeeplee_plus_member_v2');
      if (savedPlus) setPlusMember(JSON.parse(savedPlus));
    } catch {
      // ignore storage errors
    }

    async function loadInitialData() {
      setLoadingData(true);
      try {
        const [secRes, zoneRes, storeRes, adRes] = await Promise.all([
          supabase.from('market_sections').select('*').eq('is_active', true).order('sort_order'),
          supabase.from('zones').select('*').eq('is_active', true).order('sort_order'),
          supabase.from('stores').select('*').order('sort_order'),
          supabase.from('ad_banners').select('*').eq('is_active', true).order('sort_order'),
        ]);

        if (secRes.data) setSections(secRes.data);
        if (zoneRes.data) {
          setZones(zoneRes.data);
          if (zoneRes.data.length > 0) {
            setCheckoutZoneId((prev) => prev || zoneRes.data[0].id);
            setSpecialZoneId((prev) => prev || zoneRes.data[0].id);
            setNewAddrZoneId((prev) => prev || zoneRes.data[0].id);
          }
        }
        if (storeRes.data) setStores(storeRes.data);
        if (adRes.data && adRes.data.length > 0) {
          setBanners(
            adRes.data.map((b) => ({
              id: b.id,
              banner_type: b.banner_type === 'text' ? 'text' : 'image',
              badge: b.badge || '',
              title: b.title || '',
              description: b.description || '',
              cta_text: b.cta_text || '',
              action_url: b.action_url || '',
              image_url: resolveBannerImage(b),
            }))
          );
        }
      } catch {
        showToast('تعذر الاتصال بالخادم، يرجى التحقق من الإنترنت');
      } finally {
        setLoadingData(false);
      }
    }

    loadInitialData();
  }, []);

  // Persist cart
  useEffect(() => {
    try {
      localStorage.setItem('jeeplee_market_cart_v2', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  // Ad slider auto-advance
  useEffect(() => {
    if (banners.length <= 1) return;
    const timer = setInterval(() => {
      setAdIndex((prev) => (prev + 1) % banners.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [banners.length]);

  // Auth listener
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) {
        setUserId(data.session.user.id);
        setUserEmail(data.session.user.email || '');
        loadUserData(data.session.user.id);
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        setUserEmail(session.user.email || '');
        loadUserData(session.user.id);
      } else {
        setUserId(null);
        setUserEmail('');
        setProfile(null);
        setAddresses([]);
        setOrders([]);
      }
    });

    return () => sub.subscription.unsubscribe();
  }, []);

  async function loadUserData(uid: string) {
    const [profRes, addrRes, ordRes] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('addresses').select('*').eq('user_id', uid).order('created_at', { ascending: false }),
      supabase.from('orders').select('id,order_ref,zone_name,total,status,payment_method,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(20),
    ]);

    if (profRes.data) {
      const p = profRes.data as UserProfile;
      setProfile(p);
      if (p.full_name) {
        setCheckoutName((prev) => prev || p.full_name);
        setSpecialName((prev) => prev || p.full_name);
        setFinName((prev) => prev || p.full_name);
      }
      if (p.phone) {
        setCheckoutPhone((prev) => prev || p.phone || '');
        setSpecialPhone((prev) => prev || p.phone || '');
        setFinPhone((prev) => prev || p.phone || '');
      }
      if (p.default_zone_id) {
        setCheckoutZoneId(p.default_zone_id);
        setSpecialZoneId(p.default_zone_id);
      }
      if (p.plus_code && Number(p.plus_balance) > 0) {
        const mem = {
          name: p.full_name || 'مشترك بلس',
          code: p.plus_code,
          balance: Number(p.plus_balance),
          expiresAt: p.plus_expires_at || '-',
        };
        setPlusMember(mem);
        setCheckoutPayment('plus');
      }
    }
    if (addrRes.data) setAddresses(addrRes.data as SavedAddress[]);
    if (ordRes.data) setOrders(ordRes.data as OrderRecord[]);
  }

  // Filtered stores
  const filteredStores = useMemo(() => {
    const q = storeSearch.trim().toLowerCase();
    return stores.filter((s) => {
      if (selectedSection !== 'all' && s.section_id !== selectedSection) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        (s.category_label || '').toLowerCase().includes(q) ||
        (s.description || '').toLowerCase().includes(q)
      );
    });
  }, [stores, selectedSection, storeSearch]);

  // Open store menu
  async function openStoreMenu(store: Store) {
    setActiveStore(store);
    setMenuCategory('الكل');
    setMenuSearch('');
    setLoadingProducts(true);
    try {
      const { data, error } = await supabase
        .from('products')
        .select('*')
        .eq('store_id', store.id)
        .eq('is_available', true)
        .order('sort_order');
      if (error) throw error;
      setStoreProducts((data || []) as Product[]);
    } catch {
      showToast('تعذر تحميل قائمة الأصناف');
      setStoreProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  }

  const menuCategories = useMemo(() => {
    const cats = new Set<string>(['الكل']);
    storeProducts.forEach((p) => {
      if (p.category_tab) cats.add(p.category_tab);
    });
    return Array.from(cats);
  }, [storeProducts]);

  const filteredProducts = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return storeProducts.filter((p) => {
      if (menuCategory !== 'الكل' && p.category_tab !== menuCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q)
      );
    });
  }, [storeProducts, menuCategory, menuSearch]);

  // Cart helpers
  const cartCount = useMemo(() => cart.reduce((acc, item) => acc + item.qty, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0), [cart]);
  const selectedZone = useMemo(() => zones.find((z) => z.id === checkoutZoneId), [zones, checkoutZoneId]);
  const deliveryFee = selectedZone ? Number(selectedZone.delivery_fee) : 0;
  const cartTotal = cartSubtotal + deliveryFee;

  function addToCart(store: Store, product: Product, variantLabel: string, unitPrice: number) {
    const key = `${product.id}__${variantLabel}`;
    setCart((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) => (i.key === key ? { ...i, qty: i.qty + 1 } : i));
      }
      return [
        ...prev,
        {
          key,
          storeId: store.id,
          storeName: store.name,
          productId: product.id,
          name: product.name,
          variantLabel,
          unitPrice,
          qty: 1,
        },
      ];
    });
    showToast(`تمت إضافة ${product.name} إلى السلة`);
  }

  function handleProductAddClick(product: Product) {
    if (!activeStore) return;
    if (Array.isArray(product.variants) && product.variants.length > 0) {
      setVariantProduct(product);
    } else {
      addToCart(activeStore, product, '', Number(product.price));
    }
  }

  function updateCartQty(key: string, delta: number) {
    setCart((prev) =>
      prev
        .map((i) => (i.key === key ? { ...i, qty: i.qty + delta } : i))
        .filter((i) => i.qty > 0)
    );
  }

  function clearCart() {
    setCart([]);
    showToast('تم تفريغ السلة');
  }

  // GPS helper
  function captureGps(target: 'cart' | 'special') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('المتصفح لا يدعم تحديد الموقع GPS');
      return;
    }
    showToast('جاري تحديد موقعك...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        if (target === 'cart') {
          setCheckoutGps(coords);
          if (!checkoutAddress.trim()) setCheckoutAddress('موقعي عبر GPS');
        } else {
          setSpecialGps(coords);
          if (!specialAddress.trim()) setSpecialAddress('موقعي عبر GPS');
        }
        showToast('تم تحديد موقعك بنجاح 📍');
      },
      () => {
        showToast('تعذر تحديد الموقع، يرجى كتابة العنوان يدوياً');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }

  // Submit Cart Order (Supabase + WhatsApp)
  async function submitCartOrder() {
    if (cart.length === 0) {
      showToast('السلة فارغة');
      return;
    }
    if (!checkoutName.trim() || !checkoutPhone.trim()) {
      showToast('يرجى إدخال الاسم ورقم الجوال');
      return;
    }
    if (!selectedZone) {
      showToast('يرجى اختيار منطقة التوصيل');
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
          subtotal: cartSubtotal,
          delivery_fee: deliveryFee,
          total: cartTotal,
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

      // Build WhatsApp message matching v3.3.6 format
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
        `🚀 *طلب جديد — شركة جيب لي للتوصيل*`,
        `🆔 رقم الطلب: *${orderRef}*`,
        `👤 الاسم: ${checkoutName.trim()}`,
        `📱 الجوال: ${checkoutPhone.trim()}`,
        `📍 المنطقة: ${selectedZone.name} (${formatNumber(deliveryFee)} ريال)`,
        `🏠 العنوان: ${checkoutAddress.trim() || 'غير محدد'}${gpsLine}`,
        `💳 الدفع: ${paymentLabel}`,
        checkoutNotes.trim() ? `📝 ملاحظات: ${checkoutNotes.trim()}` : '',
        `\n🛒 *الطلبات:*\n${itemsLines}`,
        `\n💰 المجموع: ${formatNumber(cartSubtotal)} ريال`,
        `🛵 التوصيل: ${formatNumber(deliveryFee)} ريال`,
        `✅ *الإجمالي النهائي: ${formatNumber(cartTotal)} ريال*`,
      ]
        .filter(Boolean)
        .join('\n');

      window.open(`https://wa.me/${SITE_DEFAULTS.whatsappOrders}?text=${encodeURIComponent(msg)}`, '_blank');
      setCart([]);
      setCartOpen(false);
      showToast(`تم تسجيل الطلب ${orderRef} وتحويلك للواتساب`);
    } catch {
      showToast('حدث خطأ أثناء حفظ الطلب');
    } finally {
      setSubmittingOrder(false);
    }
  }

  // Submit Special Order
  async function submitSpecialOrder() {
    if (!specialName.trim() || !specialDetails.trim()) {
      showToast('يرجى كتابة الاسم وتفاصيل الطلب الخاص');
      return;
    }
    const zone = zones.find((z) => z.id === specialZoneId);
    setSubmittingSpecial(true);
    const orderRef = `JLS-${Date.now().toString().slice(-6)}`;
    try {
      await supabase.from('orders').insert({
        order_ref: orderRef,
        user_id: userId,
        zone_id: zone?.id ?? null,
        zone_name: zone?.name ?? '',
        customer_name: specialName.trim(),
        customer_phone: specialPhone.trim() || 'غير مضاف',
        address_text: specialAddress.trim(),
        lat: specialGps?.lat ?? null,
        lng: specialGps?.lng ?? null,
        payment_method: specialPayment,
        subtotal: 0,
        delivery_fee: zone ? Number(zone.delivery_fee) : 0,
        total: zone ? Number(zone.delivery_fee) : 0,
        notes: `طلب خاص: ${specialDetails.trim()}`,
        status: 'pending',
      });
      if (userId) loadUserData(userId);

      const gpsLine = specialGps
        ? `\n📍 الموقع: https://maps.google.com/?q=${specialGps.lat},${specialGps.lng}`
        : '';
      const msg = [
        `📦 *طلب خاص — شركة جيب لي للتوصيل*`,
        `🆔 المرجع: *${orderRef}*`,
        `👤 الاسم: ${specialName.trim()}`,
        specialPhone.trim() ? `📱 الجوال: ${specialPhone.trim()}` : '',
        zone ? `📍 المنطقة: ${zone.name} (${formatNumber(zone.delivery_fee)} ريال)` : '',
        `🏠 العنوان: ${specialAddress.trim() || 'غير محدد'}${gpsLine}`,
        `📝 *تفاصيل الطلب:*\n${specialDetails.trim()}`,
      ]
        .filter(Boolean)
        .join('\n');

      window.open(`https://wa.me/${SITE_DEFAULTS.whatsappOrders}?text=${encodeURIComponent(msg)}`, '_blank');
      setSpecialDetails('');
      showToast(`تم تسجيل الطلب الخاص ${orderRef}`);
    } catch {
      showToast('تعذر إرسال الطلب الخاص');
    } finally {
      setSubmittingSpecial(false);
    }
  }

  // Submit Finance Request
  async function submitFinanceRequest() {
    if (!finName.trim() || !finAmount.trim()) {
      showToast('يرجى إدخال الاسم والمبلغ المطلوب');
      return;
    }
    setSubmittingFin(true);
    try {
      await supabase.from('finance_requests').insert({
        user_id: userId,
        customer_name: finName.trim(),
        customer_phone: finPhone.trim() || null,
        service_type: finService,
        amount_text: finAmount.trim(),
        location_text: finLocation.trim(),
        notes: finNotes.trim(),
      });

      const msg = [
        `🏦 *طلب خدمة مالية — جيب لي*`,
        `👤 الاسم: ${finName.trim()}`,
        finPhone.trim() ? `📱 الجوال: ${finPhone.trim()}` : '',
        `💼 الخدمة: ${finService}`,
        `💵 المبلغ / التفاصيل: ${finAmount.trim()}`,
        finLocation.trim() ? `📍 الموقع: ${finLocation.trim()}` : '',
        finNotes.trim() ? `📝 ملاحظات: ${finNotes.trim()}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      window.open(`https://wa.me/${SITE_DEFAULTS.whatsappFinance}?text=${encodeURIComponent(msg)}`, '_blank');
      setFinAmount('');
      setFinNotes('');
      showToast('تم حفظ الطلب وتحويلك لخدمة العملاء المالية');
    } catch {
      showToast('تعذر إرسال الطلب المالي');
    } finally {
      setSubmittingFin(false);
    }
  }

  // Plus+ code activation via Supabase
  async function activateHomePlus() {
    const code = plusCodeInput.trim();
    if (!code) {
      setPlusError('يرجى إدخال كود الاشتراك السري أولاً.');
      return;
    }
    setPlusError('');
    setPlusChecking(true);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, plus_code, plus_balance, plus_expires_at')
        .eq('plus_code', code)
        .maybeSingle();

      if (error || !data) {
        setPlusError('لم يتم العثور على هذا الكود. تأكد من كتابته بشكل صحيح أو اشترك عبر واتساب.');
        return;
      }
      const mem = {
        name: data.full_name || 'مشترك بلس',
        code: data.plus_code || code,
        balance: Number(data.plus_balance || 0),
        expiresAt: data.plus_expires_at || '-',
      };
      setPlusMember(mem);
      setCheckoutPayment('plus');
      localStorage.setItem('jeeplee_plus_member_v2', JSON.stringify(mem));
      showToast('تم تفعيل عضوية جيب لي بلس+ بنجاح 👑');
    } catch {
      setPlusError('تعذر التحقق من الكود حالياً.');
    } finally {
      setPlusChecking(false);
    }
  }

  function deactivatePlusLocal() {
    setPlusMember(null);
    setPlusCodeInput('');
    localStorage.removeItem('jeeplee_plus_member_v2');
    if (checkoutPayment === 'plus') setCheckoutPayment('cash');
    showToast('تم إلغاء ربط كود بلس+ من هذا الجهاز');
  }

  // Auth handlers with strict Arabic validation
  async function handleSignIn() {
    setAuthError('');
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError('يرجى إدخال البريد الإلكتروني وكلمة المرور.');
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: authEmail.trim(),
        password: authPassword,
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
      } else {
        showToast('تم تسجيل الدخول بنجاح');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignUp() {
    setAuthError('');
    if (!authFullName.trim()) {
      setAuthError('يرجى إدخال الاسم الكامل للتسجيل.');
      return;
    }
    if (!authEmail.trim() || !authPassword.trim()) {
      setAuthError('يرجى إدخال البريد الإلكتروني وكلمة المرور (6 أحرف على الأقل).');
      return;
    }
    if (authPassword.length < 6) {
      setAuthError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.signUp({
        email: authEmail.trim(),
        password: authPassword,
        options: {
          data: {
            full_name: authFullName.trim(),
            phone: authPhone.trim(),
          },
        },
      });
      if (error) {
        setAuthError(translateAuthError(error.message));
      } else if (data.user) {
        await supabase.from('profiles').upsert({
          id: data.user.id,
          full_name: authFullName.trim(),
          phone: authPhone.trim() || null,
        });
        showToast('تم إنشاء حسابك بنجاح 🎉');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSignOut() {
    await supabase.auth.signOut();
    showToast('تم تسجيل الخروج');
  }

  async function handleSaveAddress() {
    if (!userId) return;
    if (!newAddrText.trim()) {
      showToast('يرجى كتابة تفاصيل العنوان');
      return;
    }
    const { error } = await supabase.from('addresses').insert({
      user_id: userId,
      label: newAddrLabel.trim() || 'المنزل',
      zone_id: newAddrZoneId || null,
      address_text: newAddrText.trim(),
    });
    if (error) {
      showToast('تعذر حفظ العنوان');
    } else {
      setNewAddrText('');
      loadUserData(userId);
      showToast('تم حفظ العنوان بنجاح');
    }
  }

  function switchTab(tab: TabKey) {
    setActiveTab(tab);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleAdClick(ad: AdBannerItem) {
    const url = ad.action_url || '';
    if (!url || url === '#jeepleePlusSection') {
      switchTab('restaurants');
      setTimeout(() => {
        document.getElementById('jeepleePlusSection')?.scrollIntoView({ behavior: 'smooth' });
      }, 80);
    } else if (url.startsWith('http')) {
      window.open(url, '_blank');
    }
  }

  const filteredZones = useMemo(() => {
    const q = pricesSearch.trim().toLowerCase();
    if (!q) return zones;
    return zones.filter((z) => z.name.toLowerCase().includes(q));
  }, [zones, pricesSearch]);

  return (
    <>
      {/* ==================== شاشة الإقلاع الحديثة ==================== */}
      {!splashRemoved && (
        <div
          className={`jl-splash-screen ${splashHiding ? 'hide' : ''}`}
          onClick={() => {
            setSplashHiding(true);
            setTimeout(() => setSplashRemoved(true), 420);
          }}
        >
          <div className="jl-splash-icon-wrap">
            <div className="jl-splash-ring" />
            <img src="/assets/app-icon.webp" alt="شعار جيب لي" />
          </div>
          <div className="jl-splash-title">شركة جيب لي للتوصيل</div>
          <div className="jl-splash-sub">JEEP LEE DELIVERY</div>
          <div className="jl-splash-bar-track">
            <div className="jl-splash-bar-fill" />
          </div>
        </div>
      )}
      {/* ==================== خلفية سائق جيب لي في مدينة سيئون ==================== */}
      <div className="seiyun-bg-stage" aria-hidden="true">
        <img
          id="seiyunPhotoLayer"
          className="seiyun-bg-photo"
          src="/assets/seiyun-bg.webp"
          alt="خلفية شركة جيب لي للتوصيل"
        />
        <div className="seiyun-bg-vignette" />
      </div>

      {/* إشعارات عائمة */}
      <div className="toast-stack" id="toastStack">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>

      {/* ==================== الشريط العلوي ==================== */}
      <header className="navbar">
        <div className="container nav-inner">
          <div className="brand-box" onClick={() => switchTab('restaurants')} title="شركة جيب لي للتوصيل">
            <div className="brand-logo-wrap" id="navLogoContainer">
              <img src="/assets/logo-main.webp" alt="شعار شركة جيب لي" />
            </div>
            <div className="brand-text">
              <h1>شركة جيب لي للتوصيل</h1>
              <span>Jeep Lee Delivery</span>
            </div>
          </div>
          <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {plusMember && (
              <button
                type="button"
                id="headerVipBadge"
                className="jl-vip-header-badge"
                onClick={() => switchTab('account')}
                title="مشترك جيب لي بلس"
              >
                👑 بلس+
              </button>
            )}
            <button
              type="button"
              className="btn-menu-trigger"
              onClick={() => setDrawerOpen(true)}
              aria-label="القائمة"
            >
              ☰ القائمة
            </button>
          </div>
        </div>
      </header>

      {/* ==================== تبويب المتاجر والصفحة الرئيسية ==================== */}
      {activeTab === 'restaurants' && (
        <>
          {/* شريط الإعلانات المتحرك */}
          {banners.length > 0 && (
            <section className="ad-slider-section top-featured-ad" id="adSliderSection" style={{ margin: '12px 0 6px' }}>
              <div className="container">
                <div className="ad-slider-wrap">
                  <div
                    className="ad-track"
                    id="adSliderTrack"
                    style={{ transform: `translateX(${adIndex * 100}%)` }}
                  >
                    {banners.map((ad) => (
                      <div key={ad.id} className="ad-slide" onClick={() => handleAdClick(ad)}>
                        {ad.image_url ? (
                          <div className="ad-image-card">
                            <img src={ad.image_url} alt={ad.title} />
                          </div>
                        ) : (
                          <div className="ad-text-card">
                            <div className="ad-text-inner">
                              {ad.badge && <span className="ad-badge">{ad.badge}</span>}
                              <h3>{ad.title}</h3>
                              {ad.description && <p>{ad.description}</p>}
                            </div>
                            {ad.cta_text && <span className="ad-cta-btn">{ad.cta_text}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  {banners.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="ad-nav ad-prev"
                        aria-label="السابق"
                        onClick={() => setAdIndex((prev) => (prev - 1 + banners.length) % banners.length)}
                      >
                        ‹
                      </button>
                      <button
                        type="button"
                        className="ad-nav ad-next"
                        aria-label="التالي"
                        onClick={() => setAdIndex((prev) => (prev + 1) % banners.length)}
                      >
                        ›
                      </button>
                      <div className="ad-dots" id="adSliderDots">
                        {banners.map((ad, idx) => (
                          <button
                            key={ad.id}
                            type="button"
                            className={`ad-dot ${idx === adIndex ? 'active' : ''}`}
                            aria-label={`إعلان ${idx + 1}`}
                            onClick={() => setAdIndex(idx)}
                          />
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
            </section>
          )}

          {/* صفحة الهبوط */}
          <section className="hero">
            <div className="container hero-grid">
              <div>
                <h2>
                  توصيل سريع، في أي <span>وقت</span> وأي <span>مكان!</span>
                </h2>
                <p style={{ marginBottom: 0 }}>
                  اختر مطعمك أو متجرك المفضل من شركاء جيب لي، حدّد طلباتك وموقعك بضغطة زر، ويصلك الطلب إلى باب بيتك.
                </p>
                <div className="hero-order-cta-wrap">
                  <a href="#restaurantsSection" className="btn-order-now">
                    اطلب الآن
                  </a>
                </div>
                <div className="hero-btns">
                  <a href="#restaurantsSection" className="btn-primary">
                    🍽️ المطاعم والمتاجر
                  </a>
                  <button type="button" className="btn-outline-light" onClick={() => switchTab('special')}>
                    📦 طلب خاص
                  </button>
                  <button type="button" className="btn-outline-light" onClick={() => setPricesOpen(true)}>
                    📍 أسعار التوصيل
                  </button>
                  <button
                    type="button"
                    className="btn-outline-light"
                    onClick={() => setGuideModal({ title: '🎬 طريقة الطلب خطوة بخطوة', url: '/guides/how-to-order.html' })}
                  >
                    🎬 طريقة الطلب
                  </button>
                </div>
                <div className="hero-stats">
                  <div className="stat-card">
                    <strong>1. اختر طلبك</strong>
                    <span>من قائمة المتاجر</span>
                  </div>
                  <div className="stat-card">
                    <strong>2. حدد موقعك</strong>
                    <span>المنطقة أو عبر GPS</span>
                  </div>
                  <div className="stat-card">
                    <strong>3. أرسل الطلب</strong>
                    <span>فوراً عبر التطبيق وواتساب</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* قسم باقة جيب لي بلس+ */}
          <section className="container plus-section" id="jeepleePlusSection">
            <div className="plus-card" id="homePlusCard">
              {!plusMember ? (
                <div id="homePlusGuestState">
                  <div className="plus-top">
                    <div className="plus-logo-box">
                      <img src="/assets/logo-dark.webp" alt="شعار جيب لي بلس" />
                    </div>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <span className="plus-badge">👑 باقة التوفير والأولوية</span>
                      <h3 className="plus-title">
                        اشترك في <span>جيب لي بلس +</span> ووفّر 6,000 ريال
                      </h3>
                      <p className="plus-sub">
                        ادفع <strong>25,000 ريال</strong> واحصل على <strong>31,000 ريال</strong> رصيد توصيل صالح لمدة 30 يوماً في 12 منطقة.
                      </p>
                    </div>
                  </div>

                  <div className="plus-activate-box">
                    <label className="plus-activate-label">🔐 أدخل كود الاشتراك السري للتحقق والتفعيل التلقائي:</label>
                    <div className="plus-input-row">
                      <input
                        type="text"
                        className="plus-input"
                        id="homePlusInput"
                        placeholder="أدخل كود الاشتراك السري"
                        value={plusCodeInput}
                        onChange={(e) => setPlusCodeInput(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && activateHomePlus()}
                      />
                      <button
                        type="button"
                        className="btn-plus-activate"
                        id="homePlusBtn"
                        disabled={plusChecking}
                        onClick={activateHomePlus}
                      >
                        {plusChecking ? 'جاري التحقق...' : 'تحقق'}
                      </button>
                    </div>
                    {plusError && (
                      <div id="homePlusError" style={{ marginTop: '6px', fontSize: '12px', color: '#FCA5A5' }}>
                        {plusError}
                      </div>
                    )}
                  </div>

                  <div className="plus-cta-row">
                    <button
                      type="button"
                      className="btn-plus-wa"
                      onClick={() =>
                        window.open(
                          `https://wa.me/${SITE_DEFAULTS.whatsappOrders}?text=${encodeURIComponent(
                            'مرحباً شركة جيب لي، أرغب بالاشتراك في باقة جيب لي بلس+ (25,000 ريال).'
                          )}`,
                          '_blank'
                        )
                      }
                    >
                      💬 اشترك الآن عبر واتساب (25,000 ريال)
                    </button>
                    <button
                      type="button"
                      className="btn-plus-toggle"
                      onClick={() => setPlusDetailsOpen((v) => !v)}
                    >
                      📋 المميزات وطريقة الاستخدام {plusDetailsOpen ? '▴' : '▾'}
                    </button>
                    <button
                      type="button"
                      className="btn-plus-toggle"
                      onClick={() => setGuideModal({ title: '👑 دليل باقة جيب لي بلس+', url: '/guides/jeeplee-plus.html' })}
                    >
                      🎬 شرح بلس +
                    </button>
                  </div>
                </div>
              ) : (
                <div id="homePlusMemberState">
                  <div className="plus-top">
                    <div className="plus-logo-box">
                      <img src="/assets/logo-dark.webp" alt="شعار جيب لي بلس" />
                    </div>
                    <div style={{ flex: 1, minWidth: '200px' }}>
                      <span className="plus-badge-active">✅ عضوية بلس مفعّلة</span>
                      <h3 className="plus-title">
                        أهلاً، <span>{plusMember.name}</span>
                      </h3>
                      <p className="plus-sub">
                        كود الاشتراك: <strong style={{ color: '#fff' }}>{plusMember.code}</strong> • طريقة الدفع مضبوطة تلقائياً على <strong>رصيد بلس</strong>
                      </p>
                    </div>
                  </div>

                  <div className="plus-bal-wrap">
                    <div className="plus-bal-top">
                      <span>رصيد التوصيل المتاح</span>
                      <strong style={{ color: '#4ADE80' }}>
                        {formatNumber(plusMember.balance)} من 31,000 ريال
                      </strong>
                    </div>
                    <div className="plus-bal-bg">
                      <div
                        className="plus-bal-fill"
                        style={{ width: `${Math.min(100, Math.round((plusMember.balance / 31000) * 100))}%` }}
                      />
                    </div>
                  </div>

                  <div className="plus-member-stats">
                    <div className="plus-stat-pill">
                      <small>الرصيد المتبقي</small>
                      <strong className="gold">{formatNumber(plusMember.balance)} ر</strong>
                    </div>
                    <div className="plus-stat-pill">
                      <small>تاريخ الانتهاء</small>
                      <strong>{plusMember.expiresAt}</strong>
                    </div>
                    <div className="plus-stat-pill">
                      <small>أولوية التوصيل</small>
                      <strong className="green">⚡ مفعّلة</strong>
                    </div>
                  </div>

                  <div className="plus-member-actions">
                    <button
                      type="button"
                      className="btn-plus-soft"
                      onClick={() => {
                        setPlusCodeInput(plusMember.code);
                        activateHomePlus();
                      }}
                    >
                      🔄 تحديث الرصيد
                    </button>
                    <button
                      type="button"
                      className="btn-plus-toggle"
                      onClick={() => setPlusDetailsOpen((v) => !v)}
                    >
                      📋 المميزات {plusDetailsOpen ? '▴' : '▾'}
                    </button>
                    <button
                      type="button"
                      className="btn-plus-out"
                      onClick={deactivatePlusLocal}
                    >
                      تبديل / إلغاء
                    </button>
                  </div>
                </div>
              )}

              {plusDetailsOpen && (
                <div id="homePlusDetails" style={{ marginTop: '14px', borderTop: '1px solid var(--border)', paddingTop: '12px' }}>
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '10px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className={`cat-pill ${plusTab === 'why' ? 'active' : ''}`}
                      onClick={() => setPlusTab('why')}
                    >
                      لماذا بلس+؟
                    </button>
                    <button
                      type="button"
                      className={`cat-pill ${plusTab === 'perks' ? 'active' : ''}`}
                      onClick={() => setPlusTab('perks')}
                    >
                      المميزات
                    </button>
                    <button
                      type="button"
                      className={`cat-pill ${plusTab === 'how' ? 'active' : ''}`}
                      onClick={() => setPlusTab('how')}
                    >
                      طريقة التفعيل
                    </button>
                  </div>
                  {plusTab === 'why' && (
                    <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7 }}>
                      تمنحك باقة جيب لي بلس+ رصيد توصيل إضافي بقيمة 6,000 ريال مجاناً عند اشتراكك بـ 25,000 ريال، مع أولوية في تجهيز وتوصيل طلباتك طوال الشهر.
                    </p>
                  )}
                  {plusTab === 'perks' && (
                    <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7 }}>
                      • رصيد 31,000 ريال صافي للتوصيل • صالح لمدة 30 يوماً في 12 منطقة • خصم تلقائي من الرصيد عند الطلب • أولوية التوصيل في أوقات الذروة.
                    </p>
                  )}
                  {plusTab === 'how' && (
                    <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7 }}>
                      1. اشترك عبر الواتساب أو أضف كودك في الأعلى • 2. تُفعّل الباقة تلقائياً في جهازك • 3. عند الطلب اختر الدفع عبر رصيد بلس+.
                    </p>
                  )}
                </div>
              )}
            </div>
          </section>

          {/* شريط التصنيفات والبحث */}
          <section className="container" style={{ marginTop: '14px' }}>
            <div className="category-bar" id="categoryBar">
              <button
                type="button"
                className={`cat-pill ${selectedSection === 'all' ? 'active' : ''}`}
                onClick={() => setSelectedSection('all')}
              >
                🍽️ الكل
              </button>
              {sections.map((sec) => (
                <button
                  key={sec.id}
                  type="button"
                  className={`cat-pill ${selectedSection === sec.id ? 'active' : ''}`}
                  onClick={() => setSelectedSection(sec.id)}
                >
                  {sec.icon} {sec.name}
                </button>
              ))}
            </div>
            <div style={{ marginTop: '10px' }}>
              <input
                type="search"
                className="jl-account-input"
                placeholder="🔍 ابحث عن مطعم أو متجر أو بقالة..."
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                style={{ marginBottom: 0 }}
              />
            </div>
          </section>

          {/* شبكة المتاجر والمطاعم */}
          <section className="container restaurants-section" id="restaurantsSection" style={{ marginTop: '16px' }}>
            <div className="section-head">
              <div>
                <h3>🍽️ المطاعم والمتاجر المتاحة</h3>
                <p>اختر المتجر لاستعراض القائمة وإضافة الأصناف إلى سلتك</p>
              </div>
              <span className="count-badge">{filteredStores.length} متجر</span>
            </div>

            {loadingData ? (
              <div className="about-card" style={{ textAlign: 'center', padding: '28px' }}>
                جاري تحميل المتاجر والقوائم...
              </div>
            ) : filteredStores.length === 0 ? (
              <div className="about-card" style={{ textAlign: 'center', padding: '28px' }}>
                لا توجد متاجر مطابقة لبحثك حالياً.
              </div>
            ) : (
              <div className="restaurants-grid" id="restaurantsGrid">
                {filteredStores.map((store) => (
                  <div
                    key={store.id}
                    className="rest-card"
                    onClick={() => openStoreMenu(store)}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="rest-logo">
                      <img src={resolveStoreLogo(store)} alt={store.name} loading="lazy" />
                    </div>
                    <div className="rest-info">
                      <div className="rest-top-row">
                        <h4>{store.name}</h4>
                        <span className={`rest-status ${store.is_open ? 'open' : 'closed'}`}>
                          {store.is_open ? 'مفتوح' : 'مغلق'}
                        </span>
                      </div>
                      <p className="rest-desc">{store.description || store.category_label}</p>
                      <div className="rest-meta">
                        <span>🏷️ {store.category_label || 'متنوع'}</span>
                        <span>⏱️ {store.delivery_time}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ==================== تبويب طلب خاص ==================== */}
      {activeTab === 'special' && (
        <section className="container" id="customOrderSection" style={{ marginTop: '18px' }}>
          <div className="jl-finance-card">
            <h2 style={{ margin: '0 0 6px', fontSize: '20px', color: '#fff' }}>📦 طلب خاص من أي مكان</h2>
            <p style={{ margin: '0 0 14px', fontSize: '13px', color: 'var(--muted)', lineHeight: 1.6 }}>
              تحتاج توصيل غرض، أو طلب من محل غير مضاف، أو صيدلية أو بقالة؟ اكتب تفاصيلك ونوصله لك فوراً.
            </p>

            <div className="jl-account-box">
              <input
                type="text"
                className="jl-account-input"
                placeholder="الاسم الكامل *"
                value={specialName}
                onChange={(e) => setSpecialName(e.target.value)}
              />
              <input
                type="tel"
                className="jl-account-input"
                placeholder="رقم الجوال (اختياري)"
                value={specialPhone}
                onChange={(e) => setSpecialPhone(e.target.value)}
              />
              <textarea
                className="jl-account-input"
                rows={4}
                placeholder="اكتب تفاصيل الطلب الخاص ومكان الشراء أو الاستلام... *"
                value={specialDetails}
                onChange={(e) => setSpecialDetails(e.target.value)}
              />
              <select
                className="jl-account-input"
                value={specialZoneId}
                onChange={(e) => setSpecialZoneId(e.target.value)}
              >
                <option value="">اختر منطقة التوصيل</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name} — {formatNumber(z.delivery_fee)} ريال
                  </option>
                ))}
              </select>
              <select
                className="jl-account-input"
                value={specialPayment}
                onChange={(e) => setSpecialPayment(e.target.value as 'cash' | 'deposit' | 'plus')}
              >
                <option value="cash">💵 كاش عند الاستلام</option>
                <option value="deposit">🏦 إيداع بنكي / محفظة</option>
                <option value="plus">👑 خصم من رصيد بلس+</option>
              </select>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                <input
                  type="text"
                  className="jl-account-input"
                  style={{ marginBottom: 0, flex: 1 }}
                  placeholder="العنوان / أقرب معلم"
                  value={specialAddress}
                  onChange={(e) => setSpecialAddress(e.target.value)}
                />
                <button
                  type="button"
                  className="btn-outline-light"
                  style={{ whiteSpace: 'nowrap', padding: '0 12px', borderRadius: '12px' }}
                  onClick={() => captureGps('special')}
                >
                  📍 GPS
                </button>
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', padding: '13px', fontSize: '15px' }}
                disabled={submittingSpecial}
                onClick={submitSpecialOrder}
              >
                {submittingSpecial ? 'جاري الإرسال...' : '🚀 إرسال الطلب الخاص عبر واتساب'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== تبويب الخدمات المالية ==================== */}
      {activeTab === 'finance' && (
        <section className="container" id="tabPanelFinance" style={{ marginTop: '18px' }}>
          <div className="jl-finance-card">
            <div className="jl-finance-hero">
              <div style={{ fontSize: '12px', fontWeight: 800, color: '#fbbf24', marginBottom: '4px' }}>
                📢 خدمات جديدة من شركة جيب لي للتوصيل ❤️💛
              </div>
              <h2 style={{ margin: '0 0 8px', fontSize: '20px', color: '#ffffff' }}>
                💸 الخدمات المالية والتحويلات
              </h2>
              <p style={{ margin: 0, fontSize: '13px', color: '#d1d5db', lineHeight: 1.6 }}>
                لا داعي للذهاب للبنوك والصرافين والانتظار! مع جيب لي نحولها لك وأنت في مكانك، بكل سهولة وراحة.
              </p>
            </div>

            <div style={{ fontSize: '14px', fontWeight: 800, color: '#fbbf24', margin: '12px 0 8px' }}>
              ✨ خدماتنا المالية تشمل:
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '8px', marginBottom: '14px' }}>
              {[
                'حوالات مالية محلية / دولية',
                'توريد وإيداع لمحافظ وبنوك',
                'سداد فواتير (نت، كهرباء، ماء)',
                'شحن رصيد وباقات اتصالات',
                'استلام وتسليم مبالغ نقدية',
                'خدمات مصرفية أخرى',
              ].map((srv) => (
                <button
                  key={srv}
                  type="button"
                  className={`cat-pill ${finService === srv ? 'active' : ''}`}
                  style={{ justifyContent: 'center', fontSize: '12px' }}
                  onClick={() => setFinService(srv)}
                >
                  {srv}
                </button>
              ))}
            </div>

            <div className="jl-account-box">
              <input
                type="text"
                className="jl-account-input"
                placeholder="الاسم الكامل *"
                value={finName}
                onChange={(e) => setFinName(e.target.value)}
              />
              <input
                type="tel"
                className="jl-account-input"
                placeholder="رقم الجوال"
                value={finPhone}
                onChange={(e) => setFinPhone(e.target.value)}
              />
              <input
                type="text"
                className="jl-account-input"
                placeholder="نوع الخدمة المطلوبة"
                value={finService}
                onChange={(e) => setFinService(e.target.value)}
              />
              <input
                type="text"
                className="jl-account-input"
                placeholder="المبلغ والعملة (مثلاً: 50,000 ريال يمني أو 500 سعودي) *"
                value={finAmount}
                onChange={(e) => setFinAmount(e.target.value)}
              />
              <input
                type="text"
                className="jl-account-input"
                placeholder="موقعك الحالي"
                value={finLocation}
                onChange={(e) => setFinLocation(e.target.value)}
              />
              <textarea
                className="jl-account-input"
                rows={3}
                placeholder="ملاحظات إضافية (رقم الحساب، اسم المستلم، إلخ)..."
                value={finNotes}
                onChange={(e) => setFinNotes(e.target.value)}
              />
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', padding: '13px', fontSize: '15px' }}
                disabled={submittingFin}
                onClick={submitFinanceRequest}
              >
                {submittingFin ? 'جاري الإرسال...' : '💸 إرسال الطلب المالي عبر واتساب'}
              </button>
            </div>
          </div>
        </section>
      )}

      {/* ==================== تبويب حسابي وطلباتي ==================== */}
      {activeTab === 'account' && (
        <section className="container" style={{ marginTop: '18px' }}>
          <div className="jl-finance-card">
            <h2 style={{ margin: '0 0 12px', fontSize: '20px', color: '#fff' }}>👤 حسابي وباقة بلس+</h2>

            {!userId ? (
              <div className="jl-account-box">
                <p style={{ fontSize: '13px', color: 'var(--muted)', marginBottom: '12px', lineHeight: 1.6 }}>
                  سجّل دخولك أو أنشئ حساباً جديداً لحفظ عناوينك ومتابعة طلباتك ورصيد باقة بلس+.
                </p>
                <input
                  type="text"
                  className="jl-account-input"
                  placeholder="الاسم الكامل (للتسجيل الجديد)"
                  value={authFullName}
                  onChange={(e) => setAuthFullName(e.target.value)}
                />
                <input
                  type="tel"
                  className="jl-account-input"
                  placeholder="رقم الجوال (للتسجيل الجديد)"
                  value={authPhone}
                  onChange={(e) => setAuthPhone(e.target.value)}
                />
                <input
                  type="email"
                  className="jl-account-input"
                  placeholder="البريد الإلكتروني *"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
                <input
                  type="password"
                  className="jl-account-input"
                  placeholder="كلمة المرور (6 أحرف فأكثر) *"
                  value={authPassword}
                  onChange={(e) => setAuthPassword(e.target.value)}
                />
                {authError && (
                  <p style={{ color: '#FCA5A5', fontSize: '13px', marginBottom: '10px', fontWeight: 700 }}>
                    ⚠️ {authError}
                  </p>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ padding: '12px', justifyContent: 'center' }}
                    disabled={authLoading}
                    onClick={handleSignIn}
                  >
                    {authLoading ? 'جاري...' : 'دخول'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline-light"
                    style={{ padding: '12px', justifyContent: 'center' }}
                    disabled={authLoading}
                    onClick={handleSignUp}
                  >
                    حساب جديد
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div className="jl-account-box" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
                  <div>
                    <strong style={{ color: '#fff', fontSize: '16px', display: 'block' }}>
                      {profile?.full_name || 'عميل جيب لي'}
                    </strong>
                    <span style={{ color: 'var(--muted)', fontSize: '12px' }}>
                      {userEmail} {profile?.phone ? `• ${profile.phone}` : ''}
                    </span>
                  </div>
                  <button type="button" className="btn-plus-out" onClick={handleSignOut}>
                    خروج
                  </button>
                </div>

                {/* العناوين المحفوظة */}
                <div className="jl-account-box">
                  <strong style={{ color: '#fbbf24', fontSize: '14px', display: 'block', marginBottom: '8px' }}>
                    📍 العناوين المحفوظة
                  </strong>
                  {addresses.length === 0 ? (
                    <p style={{ fontSize: '12px', color: 'var(--muted)', marginBottom: '10px' }}>لا توجد عناوين محفوظة بعد.</p>
                  ) : (
                    addresses.map((a) => (
                      <div key={a.id} className="jl-order-history-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div>
                          <strong style={{ color: '#fff', fontSize: '13px' }}>{a.label}</strong>
                          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{a.address_text}</div>
                        </div>
                        <button
                          type="button"
                          className="cat-pill"
                          onClick={() => {
                            if (a.zone_id) setCheckoutZoneId(a.zone_id);
                            setCheckoutAddress(a.address_text);
                            showToast(`تم اختيار عنوان ${a.label} للسلة`);
                          }}
                        >
                          استخدام
                        </button>
                      </div>
                    ))
                  )}
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '8px' }}>
                    <input
                      type="text"
                      className="jl-account-input"
                      placeholder="اسم العنوان (المنزل، العمل)"
                      value={newAddrLabel}
                      onChange={(e) => setNewAddrLabel(e.target.value)}
                    />
                    <select
                      className="jl-account-input"
                      value={newAddrZoneId}
                      onChange={(e) => setNewAddrZoneId(e.target.value)}
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <input
                    type="text"
                    className="jl-account-input"
                    placeholder="تفاصيل العنوان وأقرب معلم..."
                    value={newAddrText}
                    onChange={(e) => setNewAddrText(e.target.value)}
                  />
                  <button type="button" className="btn-outline-light" style={{ width: '100%' }} onClick={handleSaveAddress}>
                    + حفظ عنوان جديد
                  </button>
                </div>

                {/* سجل الطلبات */}
                <div className="jl-account-box">
                  <strong style={{ color: '#fbbf24', fontSize: '14px', display: 'block', marginBottom: '8px' }}>
                    🧾 طلباتي السابقة ({orders.length})
                  </strong>
                  {orders.length === 0 ? (
                    <p style={{ fontSize: '12px', color: 'var(--muted)' }}>لم تقم بأي طلبات عبر التطبيق حتى الآن.</p>
                  ) : (
                    orders.map((ord) => (
                      <div key={ord.id} className="jl-order-history-card">
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                          <strong style={{ color: '#fff', fontSize: '14px' }}>{ord.order_ref}</strong>
                          <span className={`jl-status-pill ${ord.status === 'delivered' ? 'done' : ''}`}>
                            {translateOrderStatus(ord.status)}
                          </span>
                        </div>
                        <div style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between' }}>
                          <span>{ord.zone_name || 'طلب'}</span>
                          <strong style={{ color: '#fff' }}>{formatNumber(Number(ord.total))} ريال</strong>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* ==================== السلة العائمة ==================== */}
      {cartCount > 0 && activeTab === 'restaurants' && (
        <div className="floating-cart show" id="floatingCart" onClick={() => setCartOpen(true)}>
          <div className="fc-left">
            <span className="fc-badge" id="floatingCartCount">
              {cartCount}
            </span>
            <span>عرض السلة وإتمام الطلب</span>
          </div>
          <strong id="floatingCartSubtotal">{formatNumber(cartSubtotal)} ريال</strong>
        </div>
      )}

      {/* ==================== شريط التنقل السفلي ==================== */}
      <nav className="jl-bottom-nav" id="jlBottomNav" aria-label="التنقل الرئيسي">
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'restaurants' ? 'active' : ''}`}
          onClick={() => switchTab('restaurants')}
        >
          <span className="jl-nav-icon">🍽️</span>
          <span>المتاجر</span>
        </button>
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'special' ? 'active' : ''}`}
          onClick={() => switchTab('special')}
        >
          <span className="jl-nav-icon">📦</span>
          <span>طلب خاص</span>
        </button>
        <div className="jl-nav-cart-wrap">
          <button
            type="button"
            className="jl-nav-cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label="سلة الطلب"
          >
            🛒
            <span className="jl-nav-cart-badge" id="jlBottomCartCount">
              {cartCount}
            </span>
          </button>
          <span className="jl-nav-cart-label">السلة</span>
        </div>
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'finance' ? 'active' : ''}`}
          onClick={() => switchTab('finance')}
        >
          <span className="jl-nav-icon">🏦</span>
          <span>مالية</span>
        </button>
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'account' ? 'active' : ''}`}
          onClick={() => switchTab('account')}
        >
          <span className="jl-nav-icon">👤</span>
          <span>حسابي</span>
        </button>
      </nav>

      {/* ==================== القائمة الجانبية (Drawer) ==================== */}
      {drawerOpen && (
        <div
          className="jl-drawer-backdrop open"
          id="jlDrawerBackdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDrawerOpen(false);
          }}
        >
          <div className="jl-drawer">
            <div className="jl-drawer-brand">
              <div className="jl-drawer-brand-info">
                <strong>شركة جيب لي للتوصيل</strong>
                <span>● خدمة التوصيل الأسرع</span>
              </div>
              <button type="button" className="jl-drawer-close" onClick={() => setDrawerOpen(false)} aria-label="إغلاق">
                ✕
              </button>
            </div>

            <div className="jl-drawer-group-label">عن الشركة والمعلومات</div>
            <button
              type="button"
              className="jl-drawer-item"
              onClick={() => {
                setDrawerOpen(false);
                setAboutOpen(true);
              }}
            >
              <div className="jl-di-icon jl-di-red">🏢</div>
              <div className="jl-di-text">
                من نحن<small>قصتنا، رؤيتنا، وأوقات العمل</small>
              </div>
              <span className="jl-di-chev">‹</span>
            </button>
            <button
              type="button"
              className="jl-drawer-item"
              onClick={() => {
                setDrawerOpen(false);
                setPricesOpen(true);
              }}
            >
              <div className="jl-di-icon jl-di-gold">📍</div>
              <div className="jl-di-text">
                أسعار التوصيل<small>التعرفة لجميع المناطق (12 منطقة)</small>
              </div>
              <span className="jl-di-chev">‹</span>
            </button>
            <button
              type="button"
              className="jl-drawer-item"
              onClick={() => {
                setDrawerOpen(false);
                setGuideModal({ title: '🎬 طريقة الطلب خطوة بخطوة', url: '/guides/how-to-order.html' });
              }}
            >
              <div className="jl-di-icon jl-di-green">🎬</div>
              <div className="jl-di-text">
                طريقة الطلب<small>شرح مصوّر وسريع للطلب</small>
              </div>
              <span className="jl-di-chev">‹</span>
            </button>
            <button
              type="button"
              className="jl-drawer-item"
              onClick={() => {
                setDrawerOpen(false);
                setGuideModal({ title: '👑 دليل باقة جيب لي بلس+', url: '/guides/jeeplee-plus.html' });
              }}
            >
              <div className="jl-di-icon jl-di-gold">👑</div>
              <div className="jl-di-text">
                باقة جيب لي بلس+<small>وفّر 6,000 ريال شهرياً</small>
              </div>
              <span className="jl-di-chev">‹</span>
            </button>

            <div className="jl-drawer-group-label" style={{ marginTop: '10px' }}>
              حسابي والتواصل
            </div>
            <button
              type="button"
              className="jl-drawer-item"
              onClick={() => {
                setDrawerOpen(false);
                switchTab('account');
              }}
            >
              <div className="jl-di-icon jl-di-red">👤</div>
              <div className="jl-di-text">
                حسابي وطلباتي<small>العناوين المحفوظة وسجل الطلبات</small>
              </div>
              <span className="jl-di-chev">‹</span>
            </button>

            <div className="jl-drawer-social-grid" id="drawerSocialGrid" style={{ marginTop: '12px' }}>
              <a href={`https://wa.me/${SITE_DEFAULTS.whatsappOrders}`} target="_blank" rel="noreferrer" className="jl-drawer-soc-btn">
                💬 واتساب الطلبات
              </a>
              <a href={SITE_DEFAULTS.waChannel} target="_blank" rel="noreferrer" className="jl-drawer-soc-btn">
                📢 قناة الواتساب
              </a>
            </div>

            <div className="jl-drawer-footer" id="drawerSecretFooter">
              Nawaf Balfas · v3.3.6 Market
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة منيو المتجر ==================== */}
      {activeStore && (
        <div
          className="modal-overlay open"
          id="menuModal"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveStore(null);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img
                  src={resolveStoreLogo(activeStore)}
                  alt={activeStore.name}
                  style={{ width: '38px', height: '38px', borderRadius: '10px', objectFit: 'cover' }}
                />
                <div>
                  <h3 id="menuModalTitle" style={{ margin: 0 }}>
                    {activeStore.name}
                  </h3>
                  <span style={{ fontSize: '11px', color: 'var(--muted)' }}>
                    ⏱️ {activeStore.delivery_time} • {activeStore.category_label}
                  </span>
                </div>
              </div>
              <button type="button" className="btn-close" onClick={() => setActiveStore(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body" id="menuModalBody">
              <input
                type="search"
                className="jl-account-input"
                placeholder="🔍 ابحث داخل القائمة..."
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
              />
              <div className="category-bar" style={{ marginBottom: '12px' }}>
                {menuCategories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`cat-pill ${menuCategory === cat ? 'active' : ''}`}
                    onClick={() => setMenuCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {loadingProducts ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px' }}>
                  جاري تحميل الأصناف...
                </p>
              ) : filteredProducts.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '20px' }}>
                  لا توجد أصناف مطابقة.
                </p>
              ) : (
                filteredProducts.map((p) => (
                  <div key={p.id} className="menu-item-row">
                    <div style={{ flex: 1 }}>
                      <strong style={{ color: '#fff', fontSize: '14px', display: 'block' }}>{p.name}</strong>
                      {p.description && (
                        <p style={{ fontSize: '12px', color: 'var(--muted)', margin: '2px 0 4px' }}>{p.description}</p>
                      )}
                      <span style={{ color: '#4ADE80', fontWeight: 800, fontSize: '13px' }}>
                        {Array.isArray(p.variants) && p.variants.length > 0
                          ? `يبدأ من ${formatNumber(Math.min(...p.variants.map((v) => Number(v.price))))} ريال`
                          : `${formatNumber(Number(p.price))} ريال`}
                      </span>
                    </div>
                    <button
                      type="button"
                      className="btn-add-item"
                      onClick={() => handleProductAddClick(p)}
                    >
                      + أضف
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة الخيارات / الأحجام ==================== */}
      {variantProduct && activeStore && (
        <div
          className="modal-overlay open"
          id="variantModal"
          style={{ zIndex: 250 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setVariantProduct(null);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: '420px' }}>
            <div className="modal-header">
              <h3 id="variantModalTitle">اختر الحجم / النوع — {variantProduct.name}</h3>
              <button type="button" className="btn-close" onClick={() => setVariantProduct(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body" id="variantModalBody">
              {variantProduct.variants.map((v, idx) => {
                const label = v.label || v.name || `خيار ${idx + 1}`;
                return (
                  <button
                    key={idx}
                    type="button"
                    className="menu-item-row"
                    style={{ width: '100%', textAlign: 'right', cursor: 'pointer', background: 'rgba(255,255,255,0.03)' }}
                    onClick={() => {
                      addToCart(activeStore, variantProduct, label, Number(v.price));
                      setVariantProduct(null);
                    }}
                  >
                    <strong style={{ color: '#fff' }}>{label}</strong>
                    <span style={{ color: '#4ADE80', fontWeight: 800 }}>{formatNumber(Number(v.price))} ريال</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة السلة وإتمام الطلب ==================== */}
      {cartOpen && (
        <div
          className="modal-overlay open"
          id="cartModal"
          style={{ zIndex: 240 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setCartOpen(false);
          }}
        >
          <div className="modal-sheet">
            <div className="modal-header">
              <h3>🛒 سلة الطلب وإتمام التوصيل</h3>
              <button type="button" className="btn-close" onClick={() => setCartOpen(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '28px 10px', color: 'var(--muted)' }}>
                  سلتك فارغة حالياً. تصفح المطاعم والمتاجر وأضف ما تشتهيه!
                </div>
              ) : (
                <>
                  <div id="cartItemsList">
                    {cart.map((item) => (
                      <div key={item.key} className="menu-item-row">
                        <div style={{ flex: 1 }}>
                          <strong style={{ color: '#fff', fontSize: '14px', display: 'block' }}>
                            {item.name} {item.variantLabel ? `(${item.variantLabel})` : ''}
                          </strong>
                          <span style={{ fontSize: '12px', color: 'var(--muted)' }}>
                            {item.storeName} • {formatNumber(item.unitPrice)} ريال
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <button type="button" className="qty-btn" onClick={() => updateCartQty(item.key, -1)}>
                            −
                          </button>
                          <strong style={{ color: '#fff', minWidth: '18px', textAlign: 'center' }}>{item.qty}</strong>
                          <button type="button" className="qty-btn" onClick={() => updateCartQty(item.key, 1)}>
                            +
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'flex-end', margin: '8px 0 12px' }}>
                    <button type="button" className="btn-plus-out" onClick={clearCart}>
                      🗑️ تفريغ السلة
                    </button>
                  </div>

                  <div id="checkoutFormWrap" className="jl-account-box">
                    <input
                      type="text"
                      className="jl-account-input"
                      placeholder="الاسم الكامل *"
                      value={checkoutName}
                      onChange={(e) => setCheckoutName(e.target.value)}
                    />
                    <input
                      type="tel"
                      className="jl-account-input"
                      placeholder="رقم الجوال للتواصل *"
                      value={checkoutPhone}
                      onChange={(e) => setCheckoutPhone(e.target.value)}
                    />
                    <select
                      className="jl-account-input"
                      value={checkoutZoneId}
                      onChange={(e) => setCheckoutZoneId(e.target.value)}
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name} ({formatNumber(z.delivery_fee)} ريال)
                        </option>
                      ))}
                    </select>
                    <select
                      className="jl-account-input"
                      value={checkoutPayment}
                      onChange={(e) => setCheckoutPayment(e.target.value as 'cash' | 'deposit' | 'plus')}
                    >
                      <option value="cash">💵 كاش عند الاستلام</option>
                      <option value="deposit">🏦 إيداع بنكي / محفظة</option>
                      <option value="plus">👑 خصم من رصيد بلس+</option>
                    </select>
                    <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                      <input
                        type="text"
                        className="jl-account-input"
                        style={{ marginBottom: 0, flex: 1 }}
                        placeholder="العنوان بالتفصيل / أقرب معلم"
                        value={checkoutAddress}
                        onChange={(e) => setCheckoutAddress(e.target.value)}
                      />
                      <button
                        type="button"
                        className="btn-outline-light"
                        style={{ whiteSpace: 'nowrap', padding: '0 12px', borderRadius: '12px' }}
                        onClick={() => captureGps('cart')}
                      >
                        📍 GPS
                      </button>
                    </div>
                    <input
                      type="text"
                      className="jl-account-input"
                      placeholder="ملاحظات إضافية (اختياري)"
                      value={checkoutNotes}
                      onChange={(e) => setCheckoutNotes(e.target.value)}
                    />

                    <div style={{ borderTop: '1px solid var(--border)', paddingTop: '10px', marginTop: '6px', fontSize: '13px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px', color: 'var(--muted)' }}>
                        <span>مجموع الطلبات:</span>
                        <strong>{formatNumber(cartSubtotal)} ريال</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '6px', color: 'var(--muted)' }}>
                        <span>رسوم التوصيل ({selectedZone?.name || '-'}):</span>
                        <strong>{formatNumber(deliveryFee)} ريال</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '16px', color: '#4ADE80' }}>
                        <strong>الإجمالي النهائي:</strong>
                        <strong>{formatNumber(cartTotal)} ريال</strong>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn-primary"
                      style={{ width: '100%', padding: '13px', marginTop: '12px', fontSize: '15px', justifyContent: 'center' }}
                      disabled={submittingOrder}
                      onClick={submitCartOrder}
                    >
                      {submittingOrder ? 'جاري تسجيل الطلب...' : '🚀 تأكيد وإرسال الطلب عبر واتساب'}
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة أسعار التوصيل ==================== */}
      {pricesOpen && (
        <div
          className="modal-overlay open"
          id="deliveryPricesModal"
          style={{ zIndex: 255 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setPricesOpen(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>📍 أسعار التوصيل حسب المنطقة</h3>
              <button type="button" className="btn-close" onClick={() => setPricesOpen(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <input
                type="search"
                className="jl-account-input"
                placeholder="🔍 ابحث عن منطقتك..."
                value={pricesSearch}
                onChange={(e) => setPricesSearch(e.target.value)}
              />
              {filteredZones.map((z) => (
                <div key={z.id} className="menu-item-row">
                  <strong style={{ color: '#fff' }}>{z.name}</strong>
                  <span style={{ color: '#4ADE80', fontWeight: 800 }}>{formatNumber(z.delivery_fee)} ريال</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة من نحن ==================== */}
      {aboutOpen && (
        <div
          className="modal-overlay open"
          id="aboutUsModal"
          style={{ zIndex: 260 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAboutOpen(false);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>🏢 من نحن — شركة جيب لي للتوصيل</h3>
              <button type="button" className="btn-close" onClick={() => setAboutOpen(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="about-card">
                <strong style={{ color: '#fff', display: 'block', marginBottom: '4px' }}>
                  🚀 شريكك الأسرع للتوصيل والخدمات
                </strong>
                شركة <strong>جيب لي للتوصيل (Jeep Lee Delivery)</strong> منصة توصيل محلية رائدة تخدم سيئون والغرفة وتريس والحوطة وشبام وضواحيها؛ نوصل طلبات المطاعم، البقالات، الصيدليات، الطرود، والخدمات المالية بسرعة وموثوقية عالية.
              </div>
              <div className="about-stat-grid">
                <div className="about-stat">
                  <strong>+{stores.length || 12}</strong>
                  <span>متجر ومطعم شريك</span>
                </div>
                <div className="about-stat">
                  <strong>{zones.length || 12}</strong>
                  <span>منطقة تغطية</span>
                </div>
                <div className="about-stat">
                  <strong>24/7</strong>
                  <span>متابعة فورية</span>
                </div>
              </div>
              <div className="about-card" style={{ marginTop: '10px' }}>
                <strong style={{ color: '#fbbf24', display: 'block', marginBottom: '6px' }}>🕒 أوقات العمل الرسمية</strong>
                <div style={{ fontSize: '13px', lineHeight: 1.8 }}>
                  • <strong>السبت – الخميس:</strong> {SITE_DEFAULTS.hoursSatThu}
                  <br />• <strong>الجمعة:</strong> {SITE_DEFAULTS.hoursFri}
                  <br />• <strong>المقر:</strong> {SITE_DEFAULTS.location}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة الأدلة المصورة ==================== */}
      {guideModal && (
        <div
          className="modal-overlay open"
          id="guideModal"
          style={{ zIndex: 270 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setGuideModal(null);
          }}
        >
          <div className="modal-sheet" style={{ maxWidth: '520px', height: '82dvh' }}>
            <div className="modal-header">
              <h3>{guideModal.title}</h3>
              <button type="button" className="btn-close" onClick={() => setGuideModal(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body" style={{ padding: 0, height: 'calc(100% - 56px)' }}>
              <iframe
                src={guideModal.url}
                title={guideModal.title}
                style={{ width: '100%', height: '100%', border: 'none', borderRadius: '0 0 18px 18px' }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
