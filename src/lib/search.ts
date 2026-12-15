/**
 * Arabic-aware normalization & fast search utility for Jeep Lee Platform.
 * Handles common Arabic orthographic variations (أ/إ/آ -> ا, ة -> ه, ى -> ي, diacritics, tatweel).
 */
export function normalizeArabicText(input: string): string {
  if (!input) return '';
  return String(input)
    .toLowerCase()
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // strip tashkeel & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .replace(/\s+/g, ' ');
}

export function matchesArabicQuery(target: string, query: string): boolean {
  const normQuery = normalizeArabicText(query);
  if (!normQuery) return true;
  const normTarget = normalizeArabicText(target);
  if (normTarget.includes(normQuery)) return true;
  const tokens = normQuery.split(' ').filter(Boolean);
  return tokens.every((tok) => normTarget.includes(tok));
}

export interface SearchableStore {
  id: string;
  name: string;
  category_label?: string;
  description?: string;
  section_id?: string;
  is_open: boolean;
}

export function searchStores<T extends SearchableStore>(
  stores: T[],
  query: string,
  sectionId?: string
): T[] {
  const filtered = stores.filter((store) => {
    if (sectionId && sectionId !== 'all' && store.section_id !== sectionId) {
      return false;
    }
    const haystack = [store.name, store.category_label || '', store.description || ''].join(' ');
    return matchesArabicQuery(haystack, query);
  });

  // Sort open stores before closed stores while preserving relative order
  return filtered.sort((a, b) => Number(b.is_open) - Number(a.is_open));
}
