import { useMemo, useState } from 'react';
import { FileDown, Minus, Plus, Search, X } from 'lucide-react';
import {
  MENU_CATEGORIES,
  MenuCategoryId,
  MenuItem,
  MenuZone,
  VenueSettings,
  formatNaira,
  getItemPrice,
} from '../types/menu';

interface GuestMenuViewProps {
  items: MenuItem[];
  loading: boolean;
  zone: MenuZone;
  tableLabel: string;
  settings: VenueSettings;
  tabQuantities: Record<string, number>;
  onZoneChange: (zone: MenuZone) => void;
  onIncrementItem: (itemId: string) => void;
  onDecrementItem: (itemId: string) => void;
  onOpenTab: () => void;
}

export function GuestMenuView({
  items,
  loading,
  zone,
  tableLabel,
  settings,
  tabQuantities,
  onZoneChange,
  onIncrementItem,
  onDecrementItem,
}: GuestMenuViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<
    MenuCategoryId | 'all'
  >('all');
  const [searchQuery, setSearchQuery] = useState('');

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: items.length };
    for (const cat of MENU_CATEGORIES) {
      counts[cat.id] = 0;
    }
    for (const item of items) {
      counts[item.category] = (counts[item.category] || 0) + 1;
    }
    return counts;
  }, [items]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const groupedSections = useMemo(() => {
    const filtered = items.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!normalizedQuery) return true;
      const catLabel =
        MENU_CATEGORIES.find((c) => c.id === item.category)?.label.toLowerCase() ??
        '';
      return (
        item.name.toLowerCase().includes(normalizedQuery) ||
        catLabel.includes(normalizedQuery)
      );
    });

    return MENU_CATEGORIES.map((category) => ({
      category,
      items: filtered.filter((item) => item.category === category.id),
    })).filter((section) => section.items.length > 0);
  }, [items, selectedCategory, normalizedQuery]);

  const totalMatches = useMemo(
    () => groupedSections.reduce((sum, s) => sum + s.items.length, 0),
    [groupedSections],
  );

  return (
    <div className="pb-24">
      {/* Compact Menu-First Header & Zone Switcher */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#D4AF37]/20">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F3EA] leading-tight">
              {zone === 'vip' ? 'VIP Menu' : 'Regular Menu'}
            </h1>
            <p className="text-xs sm:text-sm text-[#A89F91] mt-1">
              {tableLabel ? (
                <>
                  <span className="text-[#D4AF37] font-medium">{tableLabel}</span>
                  <span aria-hidden="true" className="mx-2 text-[#756E64]">
                    ·
                  </span>
                </>
              ) : null}
              <span>{settings.tagline}</span>
              <span aria-hidden="true" className="mx-2 text-[#756E64] hidden sm:inline">
                ·
              </span>
              <span className="hidden sm:inline">{settings.serviceHours}</span>
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Lounge pricing tier"
            className="inline-flex items-center p-1 bg-[#141210] border border-[#D4AF37]/30 self-start sm:self-auto shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={zone === 'regular'}
              onClick={() => onZoneChange('regular')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                zone === 'regular'
                  ? 'bg-[#D4AF37] text-[#0A0908]'
                  : 'text-[#A89F91] hover:text-[#F7F3EA]'
              }`}
            >
              Regular Lounge
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={zone === 'vip'}
              onClick={() => onZoneChange('vip')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                zone === 'vip'
                  ? 'bg-[#D4AF37] text-[#0A0908]'
                  : 'text-[#A89F91] hover:text-[#F7F3EA]'
              }`}
            >
              VIP Lounge
            </button>
          </div>
        </div>

        {settings.announcement.trim() ? (
          <div className="pt-3.5 text-xs sm:text-sm text-[#D6CFC3]">
            <span className="text-[#D4AF37] font-semibold mr-2">Notice</span>
            <span>{settings.announcement}</span>
          </div>
        ) : null}
      </section>

      {/* Search & Category Quick-Jump Bar */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-2">
        <div className="bg-[#141210] border border-[#D4AF37]/15 p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center gap-4">
            {/* Instant Search */}
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#A89F91] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search Jollof, Martell, Heineken, Suya, Yoghurt..."
                aria-label="Search ABA Villa menu items"
                className="w-full h-11 pl-10 pr-10 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] placeholder:text-[#756E64] focus:outline-none focus:border-[#D4AF37] transition-colors"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#A89F91] hover:text-[#F7F3EA] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              ) : null}
            </div>

            {/* Summary Count */}
            <div className="text-xs text-[#A89F91] whitespace-nowrap shrink-0 tabular-nums">
              {totalMatches} {totalMatches === 1 ? 'item' : 'items'} ·{' '}
              <span className="text-[#D4AF37]">
                {zone === 'vip' ? 'VIP Tier' : 'Regular Tier'}
              </span>
            </div>
          </div>

          {/* Horizontal Single-Line Category Tabs */}
          <div
            role="tablist"
            aria-label="Filter menu by category"
            className="mt-4 flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={selectedCategory === 'all'}
              onClick={() => setSelectedCategory('all')}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border ${
                selectedCategory === 'all'
                  ? 'bg-[#D4AF37] text-[#0A0908] border-[#D4AF37] font-semibold'
                  : 'bg-[#0A0908] text-[#A89F91] border-[#D4AF37]/15 hover:text-[#F7F3EA] hover:border-[#D4AF37]/40'
              }`}
            >
              All ({categoryCounts.all ?? 0})
            </button>

            {MENU_CATEGORIES.map((category) => {
              const isSelected = selectedCategory === category.id;
              return (
                <button
                  key={category.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedCategory(category.id)}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer border ${
                    isSelected
                      ? 'bg-[#D4AF37] text-[#0A0908] border-[#D4AF37] font-semibold'
                      : 'bg-[#0A0908] text-[#A89F91] border-[#D4AF37]/15 hover:text-[#F7F3EA] hover:border-[#D4AF37]/40'
                  }`}
                >
                  {category.label} ({categoryCounts[category.id] ?? 0})
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Menu Sections */}
      <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-10 space-y-12">
        {loading ? (
          <div className="space-y-6">
            {[1, 2].map((sectionIdx) => (
              <div key={sectionIdx} className="space-y-4">
                <div className="h-7 w-48 bg-[#1C1916] animate-pulse" />
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-10 gap-y-3">
                  {[1, 2, 3, 4, 5, 6].map((row) => (
                    <div
                      key={row}
                      className="h-14 bg-[#141210] border-b border-[#D4AF37]/10 animate-pulse"
                    />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : groupedSections.length === 0 ? (
          <div className="bg-[#141210] border border-[#D4AF37]/15 py-14 px-6 text-center">
            <h3 className="font-display text-2xl text-[#F7F3EA] mb-2">
              No matching menu items
            </h3>
            <p className="text-sm text-[#A89F91] mb-6 max-w-md mx-auto">
              We couldn’t find any items matching “{searchQuery}” in the
              selected category.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSelectedCategory('all');
              }}
              className="px-5 py-2.5 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] transition-colors cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          groupedSections.map(({ category, items: sectionItems }) => (
            <div key={category.id} id={`category-${category.id}`}>
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-1 pb-3 border-b border-[#D4AF37]/30 mb-2">
                <h2 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F3EA]">
                  {category.label}
                </h2>
                <p className="text-xs sm:text-sm text-[#A89F91]">
                  <span>{category.subtitle}</span>
                  <span aria-hidden="true" className="mx-2 text-[#756E64]">
                    ·
                  </span>
                  <span className="tabular-nums text-[#D4AF37]">
                    {sectionItems.length} selections
                  </span>
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
                {sectionItems.map((item) => {
                  const price = getItemPrice(item, zone);
                  const qty = tabQuantities[item.id] || 0;
                  const unavailable = !item.available;

                  return (
                    <div
                      key={item.id}
                      className={`py-3.5 border-b border-[#D4AF37]/12 flex items-center justify-between gap-4 transition-colors ${
                        unavailable ? 'opacity-50' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-baseline gap-2">
                          <h3
                            className={`text-sm sm:text-base font-medium truncate ${
                              unavailable
                                ? 'line-through text-[#A89F91]'
                                : 'text-[#F7F3EA]'
                            }`}
                          >
                            {item.name}
                          </h3>
                        </div>

                        {(item.featured ||
                          item.isStartingPrice ||
                          unavailable) && (
                          <p className="text-xs text-[#A89F91] mt-0.5">
                            {unavailable ? (
                              <span className="text-[#E07A5F]">
                                Currently unavailable
                              </span>
                            ) : (
                              <>
                                {item.featured ? (
                                  <span className="text-[#D4AF37]">
                                    House favorite
                                  </span>
                                ) : null}
                                {item.featured && item.isStartingPrice ? (
                                  <span aria-hidden="true" className="mx-1.5">
                                    ·
                                  </span>
                                ) : null}
                                {item.isStartingPrice ? (
                                  <span>Starting price based on fish size</span>
                                ) : null}
                              </>
                            )}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-3.5 shrink-0">
                        <span className="text-sm sm:text-base font-semibold text-[#E5C158] tabular-nums whitespace-nowrap">
                          {formatNaira(price, item.isStartingPrice)}
                        </span>

                        {unavailable ? (
                          <span className="w-10 text-right text-xs text-[#756E64]">
                            Out
                          </span>
                        ) : qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => onIncrementItem(item.id)}
                            aria-label={`Add ${item.name} to table tab`}
                            className="w-10 h-10 sm:w-9 sm:h-9 flex items-center justify-center border border-[#D4AF37]/35 text-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0A0908] transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                          >
                            <Plus className="w-4 h-4" />
                          </button>
                        ) : (
                          <div className="inline-flex items-center border border-[#D4AF37] bg-[#141210]">
                            <button
                              type="button"
                              onClick={() => onDecrementItem(item.id)}
                              aria-label={`Remove one ${item.name}`}
                              className="w-9 h-10 sm:w-8 sm:h-9 flex items-center justify-center text-[#F7F3EA] hover:bg-[#D4AF37]/20 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="w-7 text-center text-xs sm:text-sm font-semibold text-[#F7F3EA] tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onIncrementItem(item.id)}
                              aria-label={`Add another ${item.name}`}
                              className="w-9 h-10 sm:w-8 sm:h-9 flex items-center justify-center text-[#0A0908] bg-[#D4AF37] hover:bg-[#E5C158] transition-colors cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </section>

      {/* Subtle Footer with Original Printable PDF Fallback */}
      <footer className="max-w-6xl mx-auto px-4 sm:px-6 mt-16 pt-8 border-t border-[#D4AF37]/15">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="font-display text-xl tracking-[0.14em] text-[#D4AF37]">
              {settings.resortName}
            </p>
            <p className="text-xs text-[#A89F91] mt-1">
              {settings.tagline} · {settings.serviceHours}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-xs text-[#A89F91]">
            <a
              href="/assets/aistudio/ABA_VILLA_Regular_One_Sheet_ee43dc5a.pdf"
              download="ABA_VILLA_Regular_Menu.pdf"
              className="inline-flex items-center gap-1.5 hover:text-[#D4AF37] transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Regular PDF Sheet</span>
            </a>
            <span aria-hidden="true" className="text-[#756E64]">
              ·
            </span>
            <a
              href="/assets/aistudio/ABA_VILLA_VIP_One_Sheet_a0abee4b.pdf"
              download="ABA_VILLA_VIP_Menu.pdf"
              className="inline-flex items-center gap-1.5 hover:text-[#D4AF37] transition-colors whitespace-nowrap"
            >
              <FileDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>VIP PDF Sheet</span>
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
