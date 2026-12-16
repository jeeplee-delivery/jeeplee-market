'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { searchStores, matchesArabicQuery } from '../lib/search';
import { canAccessPortal } from '../lib/rbac';
import { supabase } from '../lib/supabase';
import {
  AdBannerItem,
  DEFAULT_AD_BANNERS,
  SITE_DEFAULTS,
  resolveBannerImage,
  resolveStoreLogo,
} from '../lib/defaults';
import {
  TabKey,
  MarketSection,
  Zone,
  Store,
  Product,
  CartItem,
  UserProfile,
  SavedAddress,
  OrderRecord,
  OrderItemRecord,
  ToastItem,
} from '../lib/types';
import {
  StoreIcon,
  PackageIcon,
  CartIcon,
  BankIcon,
  UserIcon,
  MenuIcon,
  CrownIcon,
  HeartIcon,
  MapPinIcon,
  ReceiptIcon,
  SupportIcon,
  LogOutIcon,
  PlayCircleIcon,
} from '../components/Icons';

import {
  formatNumber,
  translateAuthError,
  translateOrderStatus,
  openWhatsApp,
} from '../lib/formatters';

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
  const [dataError, setDataError] = useState(false);
  const [productsError, setProductsError] = useState(false);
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
  const [authSuccess, setAuthSuccess] = useState('');
  const [authMode, setAuthMode] = useState<'login' | 'signup' | 'forgot'>('login');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [accSheet, setAccSheet] = useState<null | 'orders' | 'addresses' | 'plus' | 'favorites' | 'editProfile'>(null);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);
  const [selectedOrderItems, setSelectedOrderItems] = useState<OrderItemRecord[]>([]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (variantProduct) setVariantProduct(null);
      else if (selectedOrder) setSelectedOrder(null);
      else if (accSheet) setAccSheet(null);
      else if (authModalOpen) setAuthModalOpen(false);
      else if (cartOpen) setCartOpen(false);
      else if (activeStore) setActiveStore(null);
      else if (pricesOpen) setPricesOpen(false);
      else if (aboutOpen) setAboutOpen(false);
      else if (guideModal) setGuideModal(null);
      else if (drawerOpen) setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    variantProduct,
    selectedOrder,
    accSheet,
    authModalOpen,
    cartOpen,
    activeStore,
    pricesOpen,
    aboutOpen,
    guideModal,
    drawerOpen,
  ]);
  const [loadingOrderItems, setLoadingOrderItems] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const adTouchStartX = useRef<number | null>(null);

  // Edit Profile State
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editZoneId, setEditZoneId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // New Address State
  const [newAddrLabel, setNewAddrLabel] = useState('المنزل');
  const [newAddrZoneId, setNewAddrZoneId] = useState('');
  const [newAddrText, setNewAddrText] = useState('');
  const [newAddrGps, setNewAddrGps] = useState<{ lat: number; lng: number } | null>(null);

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
      const savedFavs = localStorage.getItem('jeeplee_favorites_v1');
      if (savedFavs) setFavorites(JSON.parse(savedFavs));
    } catch {
      // ignore storage errors
    }

    loadInitialData();
  }, []);

  async function loadInitialData() {
    setLoadingData(true);
    setDataError(false);
    try {
      const [secRes, zoneRes, storeRes, adRes] = await Promise.all([
        supabase.from('market_sections').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('zones').select('*').eq('is_active', true).order('sort_order'),
        supabase.from('stores').select('*').order('sort_order'),
        supabase.from('ad_banners').select('*').eq('is_active', true).order('sort_order'),
      ]);

      if (secRes.error || storeRes.error) throw new Error('fetch_failed');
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
      setDataError(true);
      showToast('تعذر الاتصال بالخادم، يرجى التحقق من الإنترنت');
    } finally {
      setLoadingData(false);
    }
  }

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
      supabase.from('orders').select('id,order_ref,zone_name,subtotal,delivery_fee,total,status,payment_method,address_text,notes,created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(30),
    ]);

    if (profRes.data) {
      const p = profRes.data as UserProfile;
      setProfile(p);
      setEditName(p.full_name || '');
      setEditPhone(p.phone || '');
      setEditZoneId(p.default_zone_id || '');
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

  // Filtered stores (Arabic-normalized smart search + open stores first)
  const filteredStores = useMemo(() => {
    return searchStores(stores, storeSearch, selectedSection);
  }, [stores, selectedSection, storeSearch]);

  // Open store menu
  async function openStoreMenu(store: Store) {
    setActiveStore(store);
    setMenuCategory('الكل');
    setMenuSearch('');
    setProductsError(false);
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
      setProductsError(true);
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
    if (submittingOrder) return;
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

      openWhatsApp(SITE_DEFAULTS.whatsappOrders, msg);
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

      openWhatsApp(SITE_DEFAULTS.whatsappOrders, msg);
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

      openWhatsApp(SITE_DEFAULTS.whatsappFinance, msg);
      setFinAmount('');
      setFinNotes('');
      showToast('تم حفظ الطلب وتحويلك لخدمة العملاء المالية');
    } catch {
      showToast('تعذر إرسال الطلب المالي');
    } finally {
      setSubmittingFin(false);
    }
  }

  // Plus+ code activation via Supabase + Google Sheets fallback
  async function activateHomePlus() {
    const code = plusCodeInput.trim();
    if (!code) {
      setPlusError('يرجى إدخال كود الاشتراك السري أولاً.');
      return;
    }
    setPlusError('');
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
        showToast('تم تفعيل عضوية جيب لي بلس+ بنجاح 👑');
        return;
      }

      // Fallback to Google Sheets VIP script for existing Plus+ codes
      const sheetUrl = 'https://script.google.com/macros/s/AKfycbzVDUcFNJX0bHmPUDvyyRxNWkrNpj3bsbp_G1pOmkGJq9tc9oR6dEQdAZHXDJ70IU3qqA/exec';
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
        showToast('تم تفعيل عضوية جيب لي بلس+ بنجاح 👑');
        return;
      }

      setPlusError('لم يتم العثور على هذا الكود. تأكد من كتابته بشكل صحيح أو اشترك عبر واتساب.');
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

  // Realtime order updates for logged-in user
  useEffect(() => {
    if (!userId) return;
    const channel = supabase
      .channel(`orders-user-${userId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'orders', filter: `user_id=eq.${userId}` },
        (payload) => {
          const updated = payload.new as OrderRecord;
          setOrders((prev) => prev.map((o) => (o.id === updated.id ? { ...o, ...updated } : o)));
          if (selectedOrder && selectedOrder.id === updated.id) {
            setSelectedOrder((prev) => (prev ? { ...prev, ...updated } : prev));
          }
          showToast(`تحديث حالة الطلب ${updated.order_ref}: ${translateOrderStatus(updated.status)}`);
        }
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId]);

  function toggleFavorite(storeId: string) {
    setFavorites((prev) => {
      const exists = prev.includes(storeId);
      const next = exists ? prev.filter((id) => id !== storeId) : [...prev, storeId];
      try {
        localStorage.setItem('jeeplee_favorites_v1', JSON.stringify(next));
      } catch {
        // ignore
      }
      showToast(exists ? 'تمت الإزالة من المفضلة' : 'تمت الإضافة إلى المفضلة ❤️');
      return next;
    });
  }

  async function openOrderDetails(ord: OrderRecord) {
    setSelectedOrder(ord);
    setSelectedOrderItems([]);
    setLoadingOrderItems(true);
    try {
      const { data } = await supabase.from('order_items').select('*').eq('order_id', ord.id);
      if (data) setSelectedOrderItems(data as OrderItemRecord[]);
    } finally {
      setLoadingOrderItems(false);
    }
  }

  function reorderFromPast() {
    if (selectedOrderItems.length === 0) {
      showToast('لا توجد أصناف قابلة لإعادة الطلب في هذا الطلب');
      return;
    }
    const rebuilt: CartItem[] = selectedOrderItems.map((it) => ({
      key: `${it.product_id || it.product_name}__${it.variant_label || ''}`,
      storeId: it.store_id || '',
      storeName: it.store_name,
      productId: it.product_id || '',
      name: it.product_name,
      variantLabel: it.variant_label || '',
      unitPrice: Number(it.unit_price),
      qty: it.qty,
    }));
    setCart(rebuilt);
    setSelectedOrder(null);
    setAccSheet(null);
    setCartOpen(true);
    showToast('تمت إعادة تعبئة السلة بنفس طلبك السابق 🛒');
  }

  async function handleForgotPassword() {
    setAuthError('');
    setAuthSuccess('');
    if (!authEmail.trim()) {
      setAuthError('يرجى إدخال بريدك الإلكتروني لإرسال رابط الاستعادة.');
      return;
    }
    setAuthLoading(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(authEmail.trim());
      if (error) {
        setAuthError(translateAuthError(error.message));
      } else {
        setAuthSuccess('تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.');
      }
    } finally {
      setAuthLoading(false);
    }
  }

  async function handleSaveProfile() {
    if (!userId) return;
    if (!editName.trim()) {
      showToast('يرجى إدخال الاسم الكامل');
      return;
    }
    setSavingProfile(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          full_name: editName.trim(),
          phone: editPhone.trim() || null,
          default_zone_id: editZoneId || null,
        })
        .eq('id', userId);
      if (error) throw error;

      if (newPassword.trim()) {
        if (newPassword.trim().length < 6) {
          showToast('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل');
          setSavingProfile(false);
          return;
        }
        const { error: passErr } = await supabase.auth.updateUser({ password: newPassword.trim() });
        if (passErr) {
          showToast(translateAuthError(passErr.message));
          setSavingProfile(false);
          return;
        }
        setNewPassword('');
      }

      await loadUserData(userId);
      setAccSheet(null);
      showToast('تم تحديث بيانات حسابك بنجاح ✅');
    } catch {
      showToast('تعذر حفظ التعديلات، يرجى المحاولة مجدداً');
    } finally {
      setSavingProfile(false);
    }
  }

  async function deleteSavedAddress(addrId: string) {
    if (!userId) return;
    await supabase.from('addresses').delete().eq('id', addrId);
    loadUserData(userId);
    showToast('تم حذف العنوان');
  }

  function captureAddressGps() {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('المتصفح لا يدعم تحديد الموقع GPS');
      return;
    }
    showToast('جاري تحديد الموقع...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setNewAddrGps({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (!newAddrText.trim()) setNewAddrText('موقعي المحدد عبر GPS');
        showToast('تم التقاط الإحداثيات بنجاح 📍');
      },
      () => showToast('تعذر تحديد الموقع تلقائياً')
    );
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
        setAuthModalOpen(false);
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
        setAuthModalOpen(false);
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
      lat: newAddrGps?.lat ?? null,
      lng: newAddrGps?.lng ?? null,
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
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  }

  const filteredZones = useMemo(() => {
    if (!pricesSearch.trim()) return zones;
    return zones.filter((z) => matchesArabicQuery(z.name, pricesSearch));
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
            <img decoding="async" src="/assets/app-icon.webp" alt="شعار جيب لي" />
          </div>
          <div className="jl-splash-title">جيب لي ماركت</div>
          <div className="jl-splash-sub">كل ما تحتاجه. في مكان واحد.</div>
          <div className="jl-splash-bar-track">
            <div className="jl-splash-bar-fill" />
          </div>
        </div>
      )}
      {/* ==================== خلفية سائق جيب لي في مدينة سيئون ==================== */}
      <div className="seiyun-bg-stage" aria-hidden="true">
        <img decoding="async"
          id="seiyunPhotoLayer"
          className="seiyun-bg-photo"
          src="/assets/seiyun-bg.webp"
          alt="خلفية شركة جيب لي للتوصيل"
        />
        <div className="seiyun-bg-vignette" />
      </div>

      {/* إشعارات عائمة */}
      <div className="toast-stack" id="toastStack" aria-live="polite" aria-atomic="true">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.text}
          </div>
        ))}
      </div>

      {/* ==================== الشريط العلوي ==================== */}
      <header className="navbar">
        <div className="container nav-inner">
          <button type="button" className="brand-box" onClick={() => switchTab('restaurants')} title="شركة جيب لي للتوصيل">
            <div className="brand-logo-wrap" id="navLogoContainer">
              <img decoding="async" src="/assets/app-icon.webp" alt="شعار شركة جيب لي" style={{ borderRadius: "10px" }} />
            </div>
            <div className="brand-text">
              <h1>شركة جيب لي للتوصيل</h1>
              <span>Jeep Lee Delivery</span>
            </div>
          </button>
          <div className="nav-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            {plusMember && (
              <button
                type="button"
                id="headerVipBadge"
                className="jl-vip-header-badge"
                onClick={() => switchTab('account')}
                title="مشترك جيب لي بلس"
              >
                <CrownIcon size={14} color="#fbbf24" /> بلس+
              </button>
            )}
            <button
              type="button"
              className="btn-menu-trigger"
              onClick={() => setDrawerOpen(true)}
              aria-label="القائمة"
            >
              <MenuIcon size={17} /> القائمة
            </button>
          </div>
        </div>
      </header>
      <div className="container">
        <div className="portal-quick-bar" aria-label="بوابات منصة جيب لي الموحدة">
          <Link href="/track" className="portal-quick-chip">تتبع الطلب المباشر</Link>
          {profile && canAccessPortal(profile.role, 'courier') && (
            <Link href="/courier" className="portal-quick-chip">بوابة المندوب</Link>
          )}
          {profile && canAccessPortal(profile.role, 'store') && (
            <Link href="/store-portal" className="portal-quick-chip">بوابة المتجر</Link>
          )}
          {profile && canAccessPortal(profile.role, 'admin') && (
            <Link href="/admin" className="portal-quick-chip">لوحة الإدارة</Link>
          )}
        </div>
      </div>

      {/* ==================== تبويب المتاجر والصفحة الرئيسية ==================== */}
      {activeTab === 'restaurants' && (
        <>
          {/* شريط الإعلانات المتحرك */}
          {banners.length > 0 && (
            <section className="ad-slider-section top-featured-ad" id="adSliderSection" style={{ margin: '12px 0 6px' }}>
              <div className="container">
                <div
                  className="ad-slider-wrap"
                  onTouchStart={(e) => {
                    adTouchStartX.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    if (adTouchStartX.current === null || banners.length <= 1) return;
                    const diff = e.changedTouches[0].clientX - adTouchStartX.current;
                    adTouchStartX.current = null;
                    if (Math.abs(diff) > 35) {
                      if (diff < 0) setAdIndex((prev) => (prev + 1) % banners.length);
                      else setAdIndex((prev) => (prev - 1 + banners.length) % banners.length);
                    }
                  }}
                >
                  <div
                    className="ad-track"
                    id="adSliderTrack"
                    style={{ transform: `translateX(-${adIndex * 100}%)` }}
                  >
                    {banners.map((ad) => (
                      <div
                        key={ad.id}
                        className={`ad-slide ${ad.image_url ? 'is-image' : ''}`}
                        onClick={() => handleAdClick(ad)}
                      >
                        {ad.image_url ? (
                          <>
                            <img decoding="async" className="ad-full-img" src={ad.image_url} alt={ad.title} />
                            {ad.cta_text && <span className="ad-img-pill">{ad.cta_text}</span>}
                          </>
                        ) : (
                          <div className="ad-text-card" style={{ width: '100%' }}>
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

          {/* ترويسة سريعة مدمجة للجوال */}
          <section className="container">
            <div className="jl-compact-hero">
              <h2>
                توصيل سريع في أي <span>وقت</span> وأي <span>مكان!</span>
              </h2>
              <div className="jl-compact-actions">
                <button
                  type="button"
                  className="jl-compact-chip gold"
                  onClick={() => document.getElementById('jeepleePlusSection')?.scrollIntoView({ behavior: 'smooth' })}
                >
                  <CrownIcon size={15} color="#fbbf24" /> باقة بلس+
                </button>
                <button type="button" className="jl-compact-chip" onClick={() => setPricesOpen(true)}>
                  <MapPinIcon size={15} /> أسعار التوصيل
                </button>
                <button
                  type="button"
                  className="jl-compact-chip"
                  onClick={() => setGuideModal({ title: '🎬 طريقة الطلب خطوة بخطوة', url: '/guides/how-to-order.html' })}
                >
                  <PlayCircleIcon size={15} /> طريقة الطلب
                </button>
              </div>
            </div>
          </section>

          {/* شريط التصنيفات والبحث */}
          <section className="container" style={{ marginTop: '12px' }}>
            <div style={{ marginBottom: '10px' }}>
              <input
                type="search"
                className="jl-account-input"
                placeholder="🔍 ابحث عن مطعم أو متجر أو بقالة..."
                value={storeSearch}
                onChange={(e) => setStoreSearch(e.target.value)}
                style={{ marginBottom: 0 }}
              />
            </div>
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
          </section>

          {/* شبكة المتاجر والمطاعم */}
          <section className="container restaurants-section" id="restaurantsSection" style={{ marginTop: '14px' }}>
            <div className="section-head">
              <div>
                <h3>🍽️ المطاعم والمتاجر المتاحة</h3>
                <p>اختر المتجر لاستعراض القائمة وإضافة الأصناف إلى سلتك</p>
              </div>
              <span className="count-badge">{filteredStores.length} متجر</span>
            </div>

            {loadingData ? (
              <div className="restaurants-grid">
                {[1, 2, 3, 4, 5, 6].map((n) => (
                  <div key={n} className="jl-skeleton-card">
                    <div className="jl-skeleton" style={{ width: '64px', height: '64px', flexShrink: 0 }} />
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div className="jl-skeleton" style={{ width: '65%', height: '16px' }} />
                      <div className="jl-skeleton" style={{ width: '90%', height: '12px' }} />
                      <div className="jl-skeleton" style={{ width: '45%', height: '12px' }} />
                    </div>
                  </div>
                ))}
              </div>
            ) : dataError ? (
              <div className="jl-retry-card">
                <p>⚠️ تعذر تحميل المتاجر. تأكد من اتصالك بالإنترنت ثم أعد المحاولة.</p>
                <button type="button" className="btn-primary" onClick={loadInitialData}>
                  🔄 إعادة المحاولة
                </button>
              </div>
            ) : filteredStores.length === 0 ? (
              <div className="about-card" style={{ textAlign: 'center', padding: '28px' }}>
                لا توجد متاجر مطابقة لبحثك حالياً.
              </div>
            ) : (
              <div className="restaurants-grid" id="restaurantsGrid">
                {filteredStores.map((store) => (
                  <div key={store.id} className="rest-card">
                    <button
                      type="button"
                      className="rest-card-main"
                      onClick={() => openStoreMenu(store)}
                    >
                      <div className="rest-logo">
                        <img decoding="async"
                          src={resolveStoreLogo(store)}
                          alt={store.name}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = '/assets/logo-main.webp';
                          }}
                        />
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
                    </button>
                    <button
                      type="button"
                      className={`jl-fav-btn ${favorites.includes(store.id) ? 'active' : ''}`}
                      onClick={() => toggleFavorite(store.id)}
                      aria-label="إضافة للمفضلة"
                    >
                      <HeartIcon size={16} color={favorites.includes(store.id) ? '#ff2e4d' : '#d4d4d8'} filled={favorites.includes(store.id)} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* قسم باقة جيب لي بلس+ */}
          <section className="container plus-section" id="jeepleePlusSection" style={{ marginTop: '20px' }}>
            <div className="plus-card" id="homePlusCard">
              {!plusMember ? (
                <div id="homePlusGuestState">
                  <div className="plus-top">
                    <div className="plus-logo-box">
                      <img decoding="async" src="/assets/logo-dark.webp" alt="شعار جيب لي بلس" />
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
                      <img decoding="async" src="/assets/logo-dark.webp" alt="شعار جيب لي بلس" />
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

      {/* ==================== تبويب حسابي المتقدم (تصميم التطبيقات العالمية) ==================== */}
      {activeTab === 'account' && (
        <section className="container" style={{ marginTop: '16px' }}>
          {!userId ? (
            <>
              <div className="jl-acc-hero" style={{ flexDirection: 'column', textAlign: 'center', padding: '24px 18px' }}>
                <div className="jl-acc-avatar" style={{ width: '68px', height: '68px', fontSize: '28px', borderRadius: '22px' }}>
                  👑
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#fff' }}>
                    حسابك في جيب لي
                  </h2>
                  <p style={{ margin: '6px 0 14px', fontSize: '13px', color: 'var(--muted)', lineHeight: 1.6 }}>
                    سجّل دخولك لتتبع طلباتك لحظة بلحظة، إعادة الطلب بضغطة زر، حفظ عناوينك، وإدارة رصيد جيب لي بلس+.
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ justifyContent: 'center', padding: '12px' }}
                      onClick={() => {
                        setAuthMode('login');
                        setAuthError('');
                        setAuthSuccess('');
                        setAuthModalOpen(true);
                      }}
                    >
                      تسجيل الدخول
                    </button>
                    <button
                      type="button"
                      className="btn-outline-light"
                      style={{ justifyContent: 'center', padding: '12px' }}
                      onClick={() => {
                        setAuthMode('signup');
                        setAuthError('');
                        setAuthSuccess('');
                        setAuthModalOpen(true);
                      }}
                    >
                      حساب جديد
                    </button>
                  </div>
                </div>
              </div>

              <div className="jl-hub-group-title">الوصول السريع</div>
              <div className="jl-hub-group">
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('favorites')}>
                  <div className="jl-hub-icon red"><HeartIcon size={18} color="#ff2e4d" filled /></div>
                  <div className="jl-hub-text">
                    <strong>المتاجر المفضلة</strong>
                    <small>مطاعمك ومتاجرك التي قمت بحفظها</small>
                  </div>
                  <span className="jl-hub-badge">{favorites.length}</span>
                </button>
                <button type="button" className="jl-hub-row" onClick={() => setPricesOpen(true)}>
                  <div className="jl-hub-icon gold"><MapPinIcon size={18} color="#fbbf24" /></div>
                  <div className="jl-hub-text">
                    <strong>أسعار التوصيل والمناطق</strong>
                    <small>التعرفة الرسمية لـ {zones.length || 12} منطقة</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
                <button
                  type="button"
                  className="jl-hub-row"
                  onClick={() => setGuideModal({ title: '👑 دليل باقة جيب لي بلس+', url: '/guides/jeeplee-plus.html' })}
                >
                  <div className="jl-hub-icon gold"><CrownIcon size={18} color="#fbbf24" /></div>
                  <div className="jl-hub-text">
                    <strong>تعرّف على باقة جيب لي بلس+</strong>
                    <small>وفّر 6,000 ريال شهرياً مع أولوية التوصيل</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
                <button
                  type="button"
                  className="jl-hub-row"
                  onClick={() => openWhatsApp(SITE_DEFAULTS.whatsappOrders)}
                >
                  <div className="jl-hub-icon green"><SupportIcon size={18} color="#4ADE80" /></div>
                  <div className="jl-hub-text">
                    <strong>الدعم الفني وخدمة العملاء</strong>
                    <small>تواصل مباشر عبر واتساب</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
              </div>
            </>
          ) : (
            <>
              {/* بطاقة الملف الشخصي */}
              <div className="jl-acc-hero">
                <div className="jl-acc-avatar">
                  {(profile?.full_name || userEmail || 'ج').trim().charAt(0).toUpperCase()}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <h2 style={{ margin: 0, fontSize: '18px', fontWeight: 800, color: '#fff' }}>
                      {profile?.full_name || 'عميل جيب لي'}
                    </h2>
                    {plusMember && (
                      <span className="jl-status-pill" style={{ background: 'rgba(251, 191, 36, 0.2)', color: '#fbbf24' }}>
                        <CrownIcon size={14} color="#fbbf24" /> بلس+
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '12px', color: 'var(--muted)', marginTop: '3px' }}>
                    {profile?.phone || userEmail}
                  </div>
                </div>
                <button
                  type="button"
                  className="cat-pill"
                  onClick={() => setAccSheet('editProfile')}
                >
                  ✏️ تعديل
                </button>
              </div>

              {/* شريط الإحصائيات */}
              <div className="jl-acc-stats">
                <button type="button" className="jl-acc-stat-card" onClick={() => setAccSheet('orders')}>
                  <strong>{orders.length}</strong>
                  <span>طلباتي</span>
                </button>
                <button type="button" className="jl-acc-stat-card" onClick={() => setAccSheet('plus')}>
                  <strong style={{ color: '#fbbf24' }}>
                    {formatNumber(plusMember?.balance ?? Number(profile?.plus_balance || 0))}
                  </strong>
                  <span>رصيد بلس (ر)</span>
                </button>
                <button type="button" className="jl-acc-stat-card" onClick={() => setAccSheet('addresses')}>
                  <strong>{addresses.length}</strong>
                  <span>العناوين</span>
                </button>
              </div>

              {/* قائمة الحساب المتطورة */}
              <div className="jl-hub-group-title">الطلبات والخدمات</div>
              <div className="jl-hub-group">
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('orders')}>
                  <div className="jl-hub-icon red"><ReceiptIcon size={18} color="#ff2e4d" /></div>
                  <div className="jl-hub-text">
                    <strong>طلباتي وتتبع التوصيل</strong>
                    <small>متابعة حالة الطلب وإعادة الطلب بضغطة زر</small>
                  </div>
                  <span className="jl-hub-badge">{orders.length}</span>
                </button>
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('addresses')}>
                  <div className="jl-hub-icon green"><MapPinIcon size={18} color="#4ADE80" /></div>
                  <div className="jl-hub-text">
                    <strong>عناويني المحفوظة</strong>
                    <small>إدارة مواقع التوصيل وإحداثيات GPS</small>
                  </div>
                  <span className="jl-hub-badge">{addresses.length}</span>
                </button>
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('plus')}>
                  <div className="jl-hub-icon gold"><CrownIcon size={18} color="#fbbf24" /></div>
                  <div className="jl-hub-text">
                    <strong>محفظة جيب لي بلس+</strong>
                    <small>{plusMember ? `الرصيد: ${formatNumber(plusMember.balance)} ريال` : 'اشترك ووفّر 6,000 ريال'}</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('favorites')}>
                  <div className="jl-hub-icon red"><HeartIcon size={18} color="#ff2e4d" filled /></div>
                  <div className="jl-hub-text">
                    <strong>المتاجر المفضلة</strong>
                    <small>وصول سريع لمطاعمك ومتاجرك</small>
                  </div>
                  <span className="jl-hub-badge">{favorites.length}</span>
                </button>
              </div>

              <div className="jl-hub-group-title">إعدادات الحساب والدعم</div>
              <div className="jl-hub-group">
                <button type="button" className="jl-hub-row" onClick={() => setAccSheet('editProfile')}>
                  <div className="jl-hub-icon"><UserIcon size={18} color="#e4e4e7" /></div>
                  <div className="jl-hub-text">
                    <strong>الملف الشخصي والأمان</strong>
                    <small>تعديل الاسم، الجوال، وكلمة المرور</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
                <button
                  type="button"
                  className="jl-hub-row"
                  onClick={() => openWhatsApp(SITE_DEFAULTS.whatsappOrders)}
                >
                  <div className="jl-hub-icon green"><SupportIcon size={18} color="#4ADE80" /></div>
                  <div className="jl-hub-text">
                    <strong>الدعم الفني عبر واتساب</strong>
                    <small>مساعدة فورية حول الطلبات والحساب</small>
                  </div>
                  <span style={{ color: 'var(--muted)' }}>‹</span>
                </button>
                <button type="button" className="jl-hub-row" onClick={handleSignOut}>
                  <div className="jl-hub-icon red"><LogOutIcon size={18} color="#FCA5A5" /></div>
                  <div className="jl-hub-text">
                    <strong style={{ color: '#FCA5A5' }}>تسجيل الخروج</strong>
                    <small>الخروج من حسابك على هذا الجهاز</small>
                  </div>
                </button>
              </div>
            </>
          )}
        </section>
      )}

      {/* ==================== نافذة تسجيل الدخول / حساب جديد / استعادة كلمة المرور ==================== */}
      {authModalOpen && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 275 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAuthModalOpen(false);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '440px' }}>
            <div className="modal-header">
              <h3>
                {authMode === 'login'
                  ? '🔐 تسجيل الدخول'
                  : authMode === 'signup'
                  ? '✨ إنشاء حساب جديد'
                  : '🔑 استعادة كلمة المرور'}
              </h3>
              <button type="button" className="btn-close" onClick={() => setAuthModalOpen(false)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {authMode !== 'forgot' && (
                <div className="jl-acc-segmented">
                  <button
                    type="button"
                    className={`jl-acc-seg-btn ${authMode === 'login' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthMode('login');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                  >
                    تسجيل الدخول
                  </button>
                  <button
                    type="button"
                    className={`jl-acc-seg-btn ${authMode === 'signup' ? 'active' : ''}`}
                    onClick={() => {
                      setAuthMode('signup');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                  >
                    حساب جديد
                  </button>
                </div>
              )}

              {authMode === 'signup' && (
                <>
                  <div className="jl-input-group">
                    <span className="jl-input-icon">👤</span>
                    <input
                      type="text"
                      className="jl-input-field"
                      placeholder="الاسم الكامل *"
                      value={authFullName}
                      onChange={(e) => setAuthFullName(e.target.value)}
                    />
                  </div>
                  <div className="jl-input-group">
                    <span className="jl-input-icon">📱</span>
                    <input
                      type="tel"
                      className="jl-input-field"
                      placeholder="رقم الجوال (77xxxxxxx)"
                      value={authPhone}
                      onChange={(e) => setAuthPhone(e.target.value)}
                    />
                  </div>
                </>
              )}

              <div className="jl-input-group">
                <span className="jl-input-icon">✉️</span>
                <input
                  type="email"
                  className="jl-input-field"
                  placeholder="البريد الإلكتروني *"
                  value={authEmail}
                  onChange={(e) => setAuthEmail(e.target.value)}
                />
              </div>

              {authMode !== 'forgot' && (
                <div className="jl-input-group">
                  <span className="jl-input-icon">🔒</span>
                  <input
                    type={showPass ? 'text' : 'password'}
                    className="jl-input-field"
                    style={{ paddingLeft: '44px' }}
                    placeholder="كلمة المرور *"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (authMode === 'login') handleSignIn();
                        else handleSignUp();
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="jl-pass-toggle"
                    onClick={() => setShowPass((v) => !v)}
                    aria-label="إظهار كلمة المرور"
                  >
                    {showPass ? '🙈' : '👁️'}
                  </button>
                </div>
              )}

              {authMode === 'login' && (
                <div style={{ textAlign: 'left', marginBottom: '12px' }}>
                  <button
                    type="button"
                    style={{ background: 'none', border: 'none', color: '#fbbf24', fontSize: '12.5px', cursor: 'pointer' }}
                    onClick={() => {
                      setAuthMode('forgot');
                      setAuthError('');
                      setAuthSuccess('');
                    }}
                  >
                    نسيت كلمة المرور؟
                  </button>
                </div>
              )}

              {authError && (
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.14)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    color: '#FCA5A5',
                    borderRadius: '12px',
                    padding: '10px 12px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    marginBottom: '12px',
                  }}
                >
                  ⚠️ {authError}
                </div>
              )}

              {authSuccess && (
                <div
                  style={{
                    background: 'rgba(34, 197, 94, 0.14)',
                    border: '1px solid rgba(34, 197, 94, 0.35)',
                    color: '#4ADE80',
                    borderRadius: '12px',
                    padding: '10px 12px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    marginBottom: '12px',
                  }}
                >
                  ✅ {authSuccess}
                </div>
              )}

              {authMode === 'forgot' ? (
                <>
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ width: '100%', padding: '13px', justifyContent: 'center' }}
                    disabled={authLoading}
                    onClick={handleForgotPassword}
                  >
                    {authLoading ? 'جاري الإرسال...' : 'إرسال رابط الاستعادة'}
                  </button>
                  <button
                    type="button"
                    className="btn-outline-light"
                    style={{ width: '100%', padding: '10px', marginTop: '8px', justifyContent: 'center' }}
                    onClick={() => setAuthMode('login')}
                  >
                    العودة لتسجيل الدخول
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%', padding: '13px', justifyContent: 'center', fontSize: '15px' }}
                  disabled={authLoading}
                  onClick={authMode === 'login' ? handleSignIn : handleSignUp}
                >
                  {authLoading
                    ? 'جاري المعالجة...'
                    : authMode === 'login'
                    ? 'دخول إلى حسابي'
                    : 'إنشاء الحساب الآن'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نوافذ إدارة الحساب المتقدمة ==================== */}
      {accSheet === 'orders' && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 265 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccSheet(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>🧾 سجل طلباتي ({orders.length})</h3>
              <button type="button" className="btn-close" onClick={() => setAccSheet(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {orders.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px' }}>
                  لا توجد طلبات مسجلة بعد.
                </p>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="jl-order-history-card"
                    style={{ cursor: 'pointer' }}
                    onClick={() => openOrderDetails(ord)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ color: '#fff', fontSize: '14.5px' }}>{ord.order_ref}</strong>
                      <span className={`jl-status-pill ${ord.status === 'delivered' ? 'done' : ''}`}>
                        {translateOrderStatus(ord.status)}
                      </span>
                    </div>
                    <div style={{ fontSize: '12px', color: 'var(--muted)', display: 'flex', justifyContent: 'space-between' }}>
                      <span>📍 {ord.zone_name || 'طلب توصيل'}</span>
                      <strong style={{ color: '#4ADE80' }}>{formatNumber(Number(ord.total))} ريال ‹</strong>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== تفاصيل الطلب + التتبع + إعادة الطلب ==================== */}
      {selectedOrder && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 280 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setSelectedOrder(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>📦 تفاصيل الطلب {selectedOrder.order_ref}</h3>
              <button type="button" className="btn-close" onClick={() => setSelectedOrder(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {/* شريط مراحل التوصيل */}
              <div className="jl-stepper">
                {[
                  { key: 'pending', label: 'تم الاستلام', icon: '📝' },
                  { key: 'confirmed', label: 'تم التأكيد', icon: '✅' },
                  { key: 'on_the_way', label: 'في الطريق', icon: '🛵' },
                  { key: 'delivered', label: 'تم التوصيل', icon: '🎉' },
                ].map((step, idx) => {
                  const orderRank: Record<string, number> = {
                    pending: 0,
                    confirmed: 1,
                    preparing: 1,
                    on_the_way: 2,
                    delivered: 3,
                  };
                  const currentRank = orderRank[selectedOrder.status] ?? 0;
                  const stateClass = idx < currentRank ? 'done' : idx === currentRank ? 'current' : '';
                  return (
                    <div key={step.key} className={`jl-step ${stateClass}`}>
                      <span className="jl-step-dot">{step.icon}</span>
                      {step.label}
                    </div>
                  );
                })}
              </div>

              <div className="jl-account-box">
                <strong style={{ color: '#fbbf24', fontSize: '13.5px', display: 'block', marginBottom: '8px' }}>
                  الأصناف المطلوبة
                </strong>
                {loadingOrderItems ? (
                  <p style={{ fontSize: '12.5px', color: 'var(--muted)' }}>جاري تحميل الأصناف...</p>
                ) : selectedOrderItems.length === 0 ? (
                  <p style={{ fontSize: '12.5px', color: 'var(--muted)' }}>
                    {selectedOrder.notes || 'طلب خاص / غير مفصل'}
                  </p>
                ) : (
                  selectedOrderItems.map((it) => (
                    <div key={it.id} className="menu-item-row" style={{ padding: '8px 0' }}>
                      <div>
                        <strong style={{ color: '#fff', fontSize: '13.5px' }}>
                          {it.product_name} {it.variant_label ? `(${it.variant_label})` : ''}
                        </strong>
                        <div style={{ fontSize: '11.5px', color: 'var(--muted)' }}>
                          {it.store_name} × {it.qty}
                        </div>
                      </div>
                      <strong style={{ color: '#4ADE80', fontSize: '13px' }}>{formatNumber(Number(it.line_total))} ريال</strong>
                    </div>
                  ))
                )}
                <div style={{ borderTop: '1px solid var(--border)', marginTop: '8px', paddingTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '14px' }}>
                  <span style={{ color: 'var(--muted)' }}>الإجمالي الكلي:</span>
                  <strong style={{ color: '#4ADE80' }}>{formatNumber(Number(selectedOrder.total))} ريال</strong>
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                {selectedOrderItems.length > 0 && (
                  <button
                    type="button"
                    className="btn-primary"
                    style={{ justifyContent: 'center', padding: '12px' }}
                    onClick={reorderFromPast}
                  >
                    🔄 إعادة الطلب
                  </button>
                )}
                <button
                  type="button"
                  className="btn-outline-light"
                  style={{ justifyContent: 'center', padding: '12px', gridColumn: selectedOrderItems.length === 0 ? 'span 2' : undefined }}
                  onClick={() =>
                    window.open(
                      `https://wa.me/${SITE_DEFAULTS.whatsappOrders}?text=${encodeURIComponent(
                        `مرحباً جيب لي، أستفسر عن طلبي رقم ${selectedOrder.order_ref}`
                      )}`,
                      '_blank'
                    )
                  }
                >
                  💬 متابعة عبر واتساب
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة إدارة العناوين ==================== */}
      {accSheet === 'addresses' && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 265 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccSheet(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>📍 عناويني المحفوظة</h3>
              <button type="button" className="btn-close" onClick={() => setAccSheet(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {addresses.map((a) => (
                <div key={a.id} className="jl-order-history-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '8px' }}>
                  <div>
                    <strong style={{ color: '#fff', fontSize: '13.5px' }}>{a.label}</strong>
                    <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{a.address_text}</div>
                  </div>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button
                      type="button"
                      className="cat-pill"
                      onClick={() => {
                        if (a.zone_id) setCheckoutZoneId(a.zone_id);
                        setCheckoutAddress(a.address_text);
                        if (a.lat && a.lng) setCheckoutGps({ lat: a.lat, lng: a.lng });
                        setAccSheet(null);
                        showToast(`تم اختيار عنوان ${a.label} للسلة`);
                      }}
                    >
                      استخدام
                    </button>
                    <button
                      type="button"
                      className="btn-plus-out"
                      style={{ padding: '4px 9px' }}
                      onClick={() => deleteSavedAddress(a.id)}
                    >
                      🗑️
                    </button>
                  </div>
                </div>
              ))}

              <div className="jl-account-box" style={{ marginTop: '12px' }}>
                <strong style={{ color: '#fbbf24', fontSize: '13.5px', display: 'block', marginBottom: '8px' }}>
                  + إضافة عنوان جديد
                </strong>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <input
                    type="text"
                    className="jl-account-input"
                    placeholder="التسمية (المنزل، العمل)"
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
                <div style={{ display: 'flex', gap: '8px', marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="jl-account-input"
                    style={{ marginBottom: 0, flex: 1 }}
                    placeholder="تفاصيل العنوان وأقرب معلم..."
                    value={newAddrText}
                    onChange={(e) => setNewAddrText(e.target.value)}
                  />
                  <button
                    type="button"
                    className="btn-outline-light"
                    style={{ padding: '0 12px', borderRadius: '12px' }}
                    onClick={captureAddressGps}
                  >
                    📍 GPS
                  </button>
                </div>
                <button type="button" className="btn-primary" style={{ width: '100%', justifyContent: 'center' }} onClick={handleSaveAddress}>
                  حفظ العنوان
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة محفظة بلس+ ==================== */}
      {accSheet === 'plus' && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 265 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccSheet(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>👑 محفظة جيب لي بلس+</h3>
              <button type="button" className="btn-close" onClick={() => setAccSheet(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {plusMember ? (
                <div className="jl-account-box">
                  <span className="plus-badge-active">✅ عضوية بلس مفعّلة</span>
                  <h4 style={{ margin: '10px 0 6px', color: '#fff' }}>{plusMember.name}</h4>
                  <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.8 }}>
                    • كود الاشتراك: <strong style={{ color: '#fff' }}>{plusMember.code}</strong>
                    <br />• الرصيد المتبقي: <strong style={{ color: '#fbbf24' }}>{formatNumber(plusMember.balance)} ريال</strong>
                    <br />• تاريخ الانتهاء: <strong style={{ color: '#fff' }}>{plusMember.expiresAt}</strong>
                  </p>
                </div>
              ) : (
                <div className="jl-account-box">
                  <strong style={{ color: '#fbbf24', fontSize: '15px', display: 'block', marginBottom: '6px' }}>
                    وفّر 6,000 ريال شهرياً مع بلس+
                  </strong>
                  <p style={{ fontSize: '13px', color: 'var(--muted)', lineHeight: 1.7, marginBottom: '12px' }}>
                    ادفع 25,000 ريال واحصل على 31,000 ريال رصيد توصيل لمدة 30 يوماً مع أولوية التوصيل في 12 منطقة.
                  </p>
                  <button
                    type="button"
                    className="btn-plus-wa"
                    style={{ width: '100%', justifyContent: 'center' }}
                    onClick={() =>
                      window.open(
                        `https://wa.me/${SITE_DEFAULTS.whatsappOrders}?text=${encodeURIComponent(
                          'مرحباً جيب لي، أرغب بالاشتراك في باقة بلس+.'
                        )}`,
                        '_blank'
                      )
                    }
                  >
                    💬 اشترك الآن عبر واتساب
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة المتاجر المفضلة ==================== */}
      {accSheet === 'favorites' && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 265 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccSheet(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>❤️ المتاجر المفضلة ({favorites.length})</h3>
              <button type="button" className="btn-close" onClick={() => setAccSheet(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              {favorites.length === 0 ? (
                <p style={{ textAlign: 'center', color: 'var(--muted)', padding: '24px' }}>
                  اضغط على علامة القلب 🤍 فوق أي مطعم أو متجر لإضافته إلى مفضلتك.
                </p>
              ) : (
                stores
                  .filter((s) => favorites.includes(s.id))
                  .map((store) => (
                    <div
                      key={store.id}
                      className="menu-item-row"
                      style={{ cursor: 'pointer' }}
                      onClick={() => {
                        setAccSheet(null);
                        openStoreMenu(store);
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <img decoding="async"
                          src={resolveStoreLogo(store)}
                          alt={store.name}
                          style={{ width: '40px', height: '40px', borderRadius: '10px', objectFit: 'cover' }}
                        />
                        <div>
                          <strong style={{ color: '#fff', fontSize: '14px' }}>{store.name}</strong>
                          <div style={{ fontSize: '12px', color: 'var(--muted)' }}>{store.delivery_time}</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn-plus-out"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(store.id);
                        }}
                      >
                        حذف
                      </button>
                    </div>
                  ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== نافذة تعديل الملف الشخصي والأمان ==================== */}
      {accSheet === 'editProfile' && (
        <div
          className="modal-overlay open"
          style={{ zIndex: 270 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setAccSheet(null);
          }}
        >
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3>👤 تعديل الملف الشخصي والأمان</h3>
              <button type="button" className="btn-close" onClick={() => setAccSheet(null)}>
                ✕
              </button>
            </div>
            <div className="modal-body">
              <div className="jl-input-group">
                <span className="jl-input-icon">👤</span>
                <input
                  type="text"
                  className="jl-input-field"
                  placeholder="الاسم الكامل *"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </div>
              <div className="jl-input-group">
                <span className="jl-input-icon">📱</span>
                <input
                  type="tel"
                  className="jl-input-field"
                  placeholder="رقم الجوال"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                />
              </div>
              <select
                className="jl-account-input"
                value={editZoneId}
                onChange={(e) => setEditZoneId(e.target.value)}
              >
                <option value="">المنطقة الافتراضية للتوصيل</option>
                {zones.map((z) => (
                  <option key={z.id} value={z.id}>
                    {z.name}
                  </option>
                ))}
              </select>
              <div className="jl-input-group">
                <span className="jl-input-icon">🔑</span>
                <input
                  type="password"
                  className="jl-input-field"
                  placeholder="كلمة مرور جديدة (اتركه فارغاً للإبقاء)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn-primary"
                style={{ width: '100%', padding: '13px', justifyContent: 'center' }}
                disabled={savingProfile}
                onClick={handleSaveProfile}
              >
                {savingProfile ? 'جاري الحفظ...' : '💾 حفظ التعديلات'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== السلة العائمة ==================== */}
      {cartCount > 0 && activeTab === 'restaurants' && (
        <button type="button" className="floating-cart show" id="floatingCart" onClick={() => setCartOpen(true)}>
          <div className="fc-left">
            <span className="fc-badge" id="floatingCartCount">
              {cartCount}
            </span>
            <span>عرض السلة وإتمام الطلب</span>
          </div>
          <strong id="floatingCartSubtotal">{formatNumber(cartSubtotal)} ريال</strong>
        </button>
      )}

      {/* ==================== شريط التنقل السفلي ==================== */}
      <nav className="jl-bottom-nav" id="jlBottomNav" aria-label="التنقل الرئيسي">
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'restaurants' ? 'active' : ''}`}
          onClick={() => switchTab('restaurants')}
        >
          <span className="jl-nav-icon"><StoreIcon size={20} /></span>
          <span>المتاجر</span>
        </button>
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'special' ? 'active' : ''}`}
          onClick={() => switchTab('special')}
        >
          <span className="jl-nav-icon"><PackageIcon size={20} /></span>
          <span>طلب خاص</span>
        </button>
        <div className="jl-nav-cart-wrap">
          <button
            type="button"
            className="jl-nav-cart-btn"
            onClick={() => setCartOpen(true)}
            aria-label="سلة الطلب"
          >
            <CartIcon size={22} color="#ffffff" />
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
          <span className="jl-nav-icon"><BankIcon size={20} /></span>
          <span>مالية</span>
        </button>
        <button
          type="button"
          className={`jl-nav-item ${activeTab === 'account' ? 'active' : ''}`}
          onClick={() => switchTab('account')}
        >
          <span className="jl-nav-icon"><UserIcon size={20} /></span>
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
          <div className="modal-sheet" role="dialog" aria-modal="true">
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <img decoding="async"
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
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '6px 0' }}>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="jl-skeleton-card">
                      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '8px' }}>
                        <div className="jl-skeleton" style={{ width: '55%', height: '15px' }} />
                        <div className="jl-skeleton" style={{ width: '80%', height: '11px' }} />
                        <div className="jl-skeleton" style={{ width: '30%', height: '13px' }} />
                      </div>
                      <div className="jl-skeleton" style={{ width: '68px', height: '34px' }} />
                    </div>
                  ))}
                </div>
              ) : productsError ? (
                <div className="jl-retry-card">
                  <p>⚠️ تعذر تحميل قائمة الأصناف. تحقق من الاتصال ثم أعد المحاولة.</p>
                  <button type="button" className="btn-primary" onClick={() => activeStore && openStoreMenu(activeStore)}>
                    🔄 إعادة المحاولة
                  </button>
                </div>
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
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '420px' }}>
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
          <div className="modal-sheet" role="dialog" aria-modal="true">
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
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '460px' }}>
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
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '480px' }}>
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
          <div className="modal-sheet" role="dialog" aria-modal="true" style={{ maxWidth: '520px', height: '82dvh' }}>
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
