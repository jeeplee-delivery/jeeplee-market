export const STORE_LOGO_BY_ID: Record<string, string> = {
  store_1: '/assets/store-1.webp',
  store_2: '/assets/store-2.webp',
  store_3: '/assets/store-3.webp',
  store_4: '/assets/store-4.webp',
  store_5: '/assets/store-5.webp',
  store_6: '/assets/store-6.webp',
  store_7: '/assets/store-7.webp',
  store_8: '/assets/store-8.webp',
  store_9: '/assets/store-9.webp',
  store_10: '/assets/store-10.webp',
  store_11: '/assets/store-11.webp',
  store_12: '/assets/store-12.webp',
};

export const STORE_LOGO_BY_NAME: Record<string, string> = {
  'مطعم بو نايف': '/assets/store-1.webp',
  'بوفية ركن العيدروس': '/assets/store-2.webp',
  'ستار بيتزا — فرع سيئون': '/assets/store-3.webp',
  'مطاعم وبروست الوادي': '/assets/store-4.webp',
  'مطعم ساندوتش — فرع الغرفة': '/assets/store-5.webp',
  'مطعم غروب': '/assets/store-6.webp',
  'شاورما عبده': '/assets/store-7.webp',
  'كافيه ركن — RUKN': '/assets/store-8.webp',
  'كافيه موشا': '/assets/store-9.webp',
  'مطعم ستاك — Stack': '/assets/store-10.webp',
  'مطعم توب شيكن': '/assets/store-11.webp',
  'البقالة': '/assets/store-12.webp',
};

export interface AdBannerItem {
  id: string;
  banner_type: 'image' | 'text';
  badge: string;
  title: string;
  description: string;
  cta_text: string;
  action_url: string;
  image_url?: string | null;
}

export const DEFAULT_AD_BANNERS: AdBannerItem[] = [
  {
    id: 'ad_1',
    banner_type: 'image',
    badge: 'قريباً',
    title: 'مفاجأة جديدة من جيب لي — قريباً',
    description: '',
    cta_text: '',
    action_url: '#jeepleePlusSection',
    image_url: '/assets/ad-1.webp',
  },
  {
    id: 'ad_2',
    banner_type: 'image',
    badge: 'بلس+',
    title: 'باقة جيب لي بلس+ — وفّر 6,000 ريال',
    description: '',
    cta_text: '',
    action_url: '#jeepleePlusSection',
    image_url: '/assets/ad-2.webp',
  },
  {
    id: 'ad_wa_channel',
    banner_type: 'image',
    badge: 'قناة الواتساب',
    title: 'انضم لقناة جيب لي على واتساب',
    description: '',
    cta_text: 'انضم الآن',
    action_url: 'https://whatsapp.com/channel/0029VbDzrwiDeONGRumVCY2s',
    image_url: '/assets/ad-5.webp',
  },
];

export const SITE_DEFAULTS = {
  whatsappOrders: '967782910820',
  whatsappFinance: '967773709099',
  waChannel: 'https://whatsapp.com/channel/0029VbDzrwiDeONGRumVCY2s',
  hoursSatThu: '10:00 ص - 1:30 م | 4:30 م - 10:00 م',
  hoursFri: '4:30 م - 10:00 م',
  location: 'الغرفة، مدينة سيئون، والمناطق المجاورة — اليَمَن',
  currency: 'ريال',
};

export function resolveStoreLogo(store: { id?: string; name?: string; logo_url?: string | null }): string {
  if (store.logo_url && (store.logo_url.startsWith('http') || store.logo_url.startsWith('data:') || store.logo_url.startsWith('/'))) {
    return store.logo_url;
  }
  if (store.id && STORE_LOGO_BY_ID[store.id]) return STORE_LOGO_BY_ID[store.id];
  if (store.name && STORE_LOGO_BY_NAME[store.name]) return STORE_LOGO_BY_NAME[store.name];
  return '/assets/logo-main.webp';
}

export function resolveBannerImage(banner: { id?: string; image_url?: string | null }): string | null {
  if (banner.image_url && (banner.image_url.startsWith('http') || banner.image_url.startsWith('data:') || banner.image_url.startsWith('/'))) {
    return banner.image_url;
  }
  if (banner.id === 'ad_1') return '/assets/ad-1.webp';
  if (banner.id === 'ad_2') return '/assets/ad-2.webp';
  if (banner.id === 'ad_wa_channel') return '/assets/ad-5.webp';
  return null;
}
