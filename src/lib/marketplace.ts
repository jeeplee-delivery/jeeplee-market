/**
 * JEEPLEE MARKET — Dynamic Multi-Vertical Marketplace Engine
 * Enables expanding into new commercial verticals (Food, Grocery, Fashion,
 * Beauty, Electronics, Home, Family, Services) without code rewrites.
 */

export type VerticalType =
  | 'food'
  | 'grocery'
  | 'fashion'
  | 'beauty'
  | 'electronics'
  | 'home'
  | 'family'
  | 'specialty'
  | 'services';

export interface AttributeFieldSchema {
  key: string;
  labelAr: string;
  labelEn: string;
  type: 'text' | 'select' | 'number' | 'boolean';
  required?: boolean;
  options?: string[];
}

export interface VerticalTemplate {
  type: VerticalType;
  nameAr: string;
  nameEn: string;
  icon: string;
  attributeSchema: AttributeFieldSchema[];
}

export const VERTICAL_TEMPLATES: Record<VerticalType, VerticalTemplate> = {
  food: {
    type: 'food',
    nameAr: 'المطاعم والأطعمة',
    nameEn: 'Restaurants & Food',
    icon: '🍽️',
    attributeSchema: [
      { key: 'size', labelAr: 'الحجم', labelEn: 'Size', type: 'select', options: ['صغير', 'وسط', 'كبير', 'عائلي'] },
      { key: 'spice_level', labelAr: 'درجة الحرارة', labelEn: 'Spice Level', type: 'select', options: ['عادي', 'متوسط', 'حار'] },
      { key: 'prep_notes', labelAr: 'ملاحظات التحضير', labelEn: 'Prep Notes', type: 'text' },
    ],
  },
  grocery: {
    type: 'grocery',
    nameAr: 'البقالة والمواد الغذائية',
    nameEn: 'Grocery & Essentials',
    icon: '🛒',
    attributeSchema: [
      { key: 'weight', labelAr: 'الوزن / الحجم', labelEn: 'Weight / Volume', type: 'text', required: true },
      { key: 'unit', labelAr: 'الوحدة', labelEn: 'Unit', type: 'select', options: ['حبة', 'كيلو', 'كرتون', 'عبوة'] },
    ],
  },
  fashion: {
    type: 'fashion',
    nameAr: 'الأزياء والموضة',
    nameEn: 'Fashion & Apparel',
    icon: '👕',
    attributeSchema: [
      { key: 'size', labelAr: 'المقاس', labelEn: 'Size', type: 'select', required: true, options: ['S', 'M', 'L', 'XL', 'XXL', 'XXXL'] },
      { key: 'color', labelAr: 'اللون', labelEn: 'Color', type: 'text', required: true },
      { key: 'material', labelAr: 'الخامة', labelEn: 'Material', type: 'text' },
    ],
  },
  beauty: {
    type: 'beauty',
    nameAr: 'الجمال والعناية الشخصية',
    nameEn: 'Beauty & Personal Care',
    icon: '✨',
    attributeSchema: [
      { key: 'volume_ml', labelAr: 'السعة (مل)', labelEn: 'Volume (ml)', type: 'text' },
      { key: 'scent_or_shade', labelAr: 'الدرجة / الرائحة', labelEn: 'Shade / Scent', type: 'text' },
    ],
  },
  electronics: {
    type: 'electronics',
    nameAr: 'الإلكترونيات والتقنية',
    nameEn: 'Electronics & Tech',
    icon: '📱',
    attributeSchema: [
      { key: 'model', labelAr: 'الموديل', labelEn: 'Model', type: 'text', required: true },
      { key: 'warranty', labelAr: 'الضمان', labelEn: 'Warranty', type: 'text' },
      { key: 'specs', labelAr: 'المواصفات', labelEn: 'Specifications', type: 'text' },
    ],
  },
  home: {
    type: 'home',
    nameAr: 'المنزل والأثاث',
    nameEn: 'Home & Furniture',
    icon: '🏠',
    attributeSchema: [
      { key: 'dimensions', labelAr: 'الأبعاد', labelEn: 'Dimensions', type: 'text' },
      { key: 'color', labelAr: 'اللون', labelEn: 'Color', type: 'text' },
      { key: 'material', labelAr: 'الخامة', labelEn: 'Material', type: 'text' },
    ],
  },
  family: {
    type: 'family',
    nameAr: 'الأسرة والأطفال',
    nameEn: 'Family & Kids',
    icon: '🎒',
    attributeSchema: [
      { key: 'age_group', labelAr: 'الفئة العمرية', labelEn: 'Age Group', type: 'text' },
      { key: 'color', labelAr: 'اللون', labelEn: 'Color', type: 'text' },
    ],
  },
  specialty: {
    type: 'specialty',
    nameAr: 'الهدايا والزهور والهوايات',
    nameEn: 'Gifts, Flowers & Specialty',
    icon: '🎁',
    attributeSchema: [
      { key: 'gift_note', labelAr: 'بطاقة إهداء', labelEn: 'Gift Card Note', type: 'text' },
      { key: 'wrapping', labelAr: 'التغليف', labelEn: 'Wrapping', type: 'select', options: ['قياسي', 'فاخر'] },
    ],
  },
  services: {
    type: 'services',
    nameAr: 'الخدمات والتوصيل الخاص',
    nameEn: 'Services & Concierge',
    icon: '📦',
    attributeSchema: [
      { key: 'service_window', labelAr: 'الوقت المفضل', labelEn: 'Preferred Time', type: 'text' },
      { key: 'pickup_location', labelAr: 'نقطة الاستلام', labelEn: 'Pickup Point', type: 'text' },
    ],
  },
};

export function getVerticalSchema(vertical: string | null | undefined): AttributeFieldSchema[] {
  const key = (vertical || 'food') as VerticalType;
  return (VERTICAL_TEMPLATES[key] || VERTICAL_TEMPLATES.food).attributeSchema;
}

export interface AttributeValidationResult {
  valid: boolean;
  missingFields: string[];
}

export function validateProductAttributes(
  vertical: VerticalType,
  values: Record<string, string | number | boolean | undefined>
): AttributeValidationResult {
  const schema = getVerticalSchema(vertical);
  const missingFields = [] as string[];
  for (const field of schema) {
    if (field.required) {
      const val = values[field.key];
      if (val === undefined || val === null || String(val).trim() === '') {
        missingFields.push(field.key);
      }
    }
  }
  return { valid: missingFields.length === 0, missingFields };
}

export interface SearchableCatalogItem {
  id: string;
  name: string;
  price: number;
  is_available?: boolean;
  store_id?: string;
  category_tab?: string;
  brand?: string | null;
}

export function filterAndSortProducts<T extends SearchableCatalogItem>(
  products: T[],
  options: {
    minPrice?: number | null;
    maxPrice?: number | null;
    onlyAvailable?: boolean;
    sortBy?: 'default' | 'price_asc' | 'price_desc';
  }
): T[] {
  let result = products.filter((p) => {
    if (options.onlyAvailable && p.is_available === false) return false;
    if (options.minPrice != null && p.price < options.minPrice) return false;
    if (options.maxPrice != null && p.price > options.maxPrice) return false;
    return true;
  });

  if (options.sortBy === 'price_asc') {
    result = [...result].sort((a, b) => a.price - b.price);
  } else if (options.sortBy === 'price_desc') {
    result = [...result].sort((a, b) => b.price - a.price);
  }
  return result;
}
