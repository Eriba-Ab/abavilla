import { ReceiptText } from 'lucide-react';
import { AppView } from '../types/menu';

interface NavbarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  tabItemCount: number;
  onOpenTab: () => void;
}

export function Navbar({
  activeView,
  onNavigate,
  tabItemCount,
  onOpenTab,
}: NavbarProps) {
  const navItems: { id: AppView; label: string }[] = [
    { id: 'menu', label: 'Menu' },
    { id: 'qr', label: 'QR Codes' },
    { id: 'admin', label: 'Staff Admin' },
  ];

  const showStaffNav = activeView === 'qr' || activeView === 'admin';

  return (
    <header className="print-hide sticky top-0 z-40 bg-[#0A0908]/95 backdrop-blur-md border-b border-[#D4AF37]/20">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <button
          type="button"
          onClick={() => onNavigate('menu')}
          className="font-display text-xl sm:text-2xl font-semibold tracking-[0.14em] text-[#D4AF37] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37] focus-visible:outline-offset-4"
        >
          ABA VILLA
        </button>

        {/* Zone 2: Staff navigation links (hidden on public guest menu) */}
        {showStaffNav ? (
          <nav
            aria-label="Staff navigation"
            className="flex items-center gap-4 sm:gap-7 overflow-x-auto no-scrollbar"
          >
            {navItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onNavigate(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1 text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D4AF37] focus-visible:outline-offset-4 ${
                    isActive
                      ? 'text-[#F7F3EA]'
                      : 'text-[#A89F91] hover:text-[#F7F3EA]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[1px] h-[1.5px] bg-[#D4AF37]"
                    />
                  )}
                </button>
              );
            })}
          </nav>
        ) : null}

        {/* Zone 3: Single Primary Action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onOpenTab}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold bg-[#D4AF37] text-[#0A0908] hover:bg-[#E5C158] transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#F7F3EA] focus-visible:outline-offset-2"
          >
            <ReceiptText className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="tabular-nums">
              {tabItemCount > 0 ? `Tab (${tabItemCount})` : 'Table Tab'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
