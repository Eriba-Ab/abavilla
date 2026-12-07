export type MenuCategoryId =
  | 'food'
  | 'spirits'
  | 'beers'
  | 'wine'
  | 'soft-drinks'
  | 'yoghurt-ice-cream';

export type MenuZone = 'regular' | 'vip';

export type AppView = 'menu' | 'qr' | 'admin';

export interface MenuItem {
  id: string;
  name: string;
  category: MenuCategoryId;
  regularPrice: number;
  vipPrice: number;
  isStartingPrice: boolean;
  available: boolean;
  featured: boolean;
  sortOrder: number;
  isPublic: boolean;
}

export interface VenueSettings {
  resortName: string;
  tagline: string;
  announcement: string;
  serviceHours: string;
  isPublic: boolean;
}

export interface CategoryMeta {
  id: MenuCategoryId;
  label: string;
  shortLabel: string;
  subtitle: string;
}

export const MENU_CATEGORIES: CategoryMeta[] = [
  {
    id: 'food',
    label: 'Food & Grill',
    shortLabel: 'Food',
    subtitle: 'Smoky Jollof, whole fish barbecue, suya, kilishi & Nigerian classics',
  },
  {
    id: 'spirits',
    label: 'Spirits & Bitters',
    shortLabel: 'Spirits',
    subtitle: 'Reserve cognacs, whiskeys, bitters & signature house bottles',
  },
  {
    id: 'beers',
    label: 'Beers',
    shortLabel: 'Beers',
    subtitle: 'Ice-cold lagers, stouts & chilled resort favorites',
  },
  {
    id: 'wine',
    label: 'Wine',
    shortLabel: 'Wine',
    subtitle: 'Sparkling, sweet & classic table selections',
  },
  {
    id: 'soft-drinks',
    label: 'Soft Drinks',
    shortLabel: 'Soft Drinks',
    subtitle: 'Chilled sodas, energy blends, malts & mineral water',
  },
  {
    id: 'yoghurt-ice-cream',
    label: 'Yoghurt & Ice Cream',
    shortLabel: 'Yoghurt & Cream',
    subtitle: 'Creamy yoghurts, fura blends, dairy drinks & chilled scoops',
  },
];

export const DEFAULT_VENUE_SETTINGS: VenueSettings = {
  resortName: 'ABA VILLA',
  tagline: 'Great Food · Great Taste · Happy Customers!',
  announcement: '',
  serviceHours: 'Open Daily · Kitchen & Lounge Service',
  isPublic: true,
};

export const VALID_CATEGORIES: MenuCategoryId[] = [
  'food',
  'spirits',
  'beers',
  'wine',
  'soft-drinks',
  'yoghurt-ice-cream',
];

export function formatNaira(amount: number, isStartingPrice = false): string {
  const safeAmount = Number.isFinite(amount) ? Math.max(0, Math.round(amount)) : 0;
  const formatted = new Intl.NumberFormat('en-NG').format(safeAmount);
  return `₦${formatted}${isStartingPrice ? '+' : ''}`;
}

export function getItemPrice(item: MenuItem, zone: MenuZone): number {
  return zone === 'vip' ? item.vipPrice : item.regularPrice;
}

export function getCategoryLabel(categoryId: MenuCategoryId): string {
  return MENU_CATEGORIES.find((c) => c.id === categoryId)?.label ?? categoryId;
}

export function slugifyItemId(category: MenuCategoryId, name: string): string {
  const base = `${category}-${name}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 96);
  return base || `item-${Date.now()}`;
}
