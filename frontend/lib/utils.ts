export const formatPrice = (price: number): string => {
  return new Intl.NumberFormat('en-NG', {
    style: 'currency',
    currency: 'NGN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(price);
};

export const categories = [
  'Necklaces & Pendants',
  'Rings',
  'Bracelets & Bangles',
  'Earrings & Sets',
  'Watches',
  'Customised Jewelry',
  'Airpods',
  'Bag',
  'Power Bank'
];

export const categorySlugMap: Record<string, string> = {
  'necklaces-pendants': 'Necklaces & Pendants',
  'rings': 'Rings',
  'bracelets-bangles': 'Bracelets & Bangles',
  'earrings-sets': 'Earrings & Sets',
  'watches': 'Watches',
  'customised-jewelry': 'Customised Jewelry',
  'airpod': 'Airpods',
  'airpods': 'Airpods',
  'bag': 'Bag',
  'bags': 'Bag',
  'power-bank': 'Power Bank',
  'powerbank': 'Power Bank',
};

export function normalizeCategoryParam(value?: string | null) {
  if (!value) return 'all';
  const raw = value.trim();
  if (!raw) return 'all';
  if (categories.includes(raw)) return raw;
  const slug = raw.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return categorySlugMap[slug] || raw;
}
