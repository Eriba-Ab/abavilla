import { useEffect, useState } from 'react';
import { Check, Copy, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  MenuItem,
  MenuZone,
  formatNaira,
  getItemPrice,
} from '../types/menu';

interface TableTabDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  showStickyBar: boolean;
  onOpen: () => void;
  zone: MenuZone;
  onZoneChange: (zone: MenuZone) => void;
  tableLabel: string;
  onTableLabelChange: (val: string) => void;
  items: MenuItem[];
  quantities: Record<string, number>;
  onIncrement: (itemId: string) => void;
  onDecrement: (itemId: string) => void;
  onClear: () => void;
}

export function TableTabDrawer({
  isOpen,
  onClose,
  showStickyBar,
  onOpen,
  zone,
  onZoneChange,
  tableLabel,
  onTableLabelChange,
  items,
  quantities,
  onIncrement,
  onDecrement,
  onClear,
}: TableTabDrawerProps) {
  const [notes, setNotes] = useState('');
  const [copied, setCopied] = useState(false);

  const lineItems = items
    .filter((item) => (quantities[item.id] || 0) > 0)
    .map((item) => {
      const qty = quantities[item.id] || 0;
      const unitPrice = getItemPrice(item, zone);
      return {
        item,
        qty,
        unitPrice,
        subtotal: unitPrice * qty,
      };
    });

  const totalCount = lineItems.reduce((sum, li) => sum + li.qty, 0);
  const totalAmount = lineItems.reduce((sum, li) => sum + li.subtotal, 0);
  const hasStartingPriceItem = lineItems.some((li) => li.item.isStartingPrice);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const handleCopyOrder = async () => {
    if (lineItems.length === 0) return;
    const zoneHeading = zone === 'vip' ? 'VIP Lounge' : 'Regular Lounge';
    const headerLines = [
      `ABA VILLA — Table Order (${zoneHeading})`,
      tableLabel.trim() ? `Location: ${tableLabel.trim()}` : null,
      '',
    ].filter((l) => l !== null);

    const itemLines = lineItems.map(
      (li) =>
        `${li.qty}x ${li.item.name} — ${formatNaira(
          li.subtotal,
          li.item.isStartingPrice,
        )}`,
    );

    const footerLines = [
      '',
      `Estimated Total: ${formatNaira(totalAmount, hasStartingPriceItem)}`,
      notes.trim() ? `Notes: ${notes.trim()}` : null,
    ].filter((l) => l !== null);

    const text = [...headerLines, ...itemLines, ...footerLines].join('\n');

    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    }
  };

  return (
    <>
      {/* Slim Sticky Bottom Summary Bar (<= 56px height to respect 15% mobile sticky cap) */}
      {showStickyBar && totalCount > 0 && !isOpen ? (
        <div className="print-hide fixed bottom-0 left-0 right-0 z-30 bg-[#141210]/96 backdrop-blur-md border-t border-[#D4AF37]/35">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-[#A89F91] truncate">
                <span className="tabular-nums text-[#F7F3EA] font-medium">
                  {totalCount} {totalCount === 1 ? 'item' : 'items'}
                </span>
                <span aria-hidden="true" className="mx-1.5">
                  ·
                </span>
                <span>{zone === 'vip' ? 'VIP Lounge' : 'Regular Lounge'}</span>
              </p>
              <p className="text-base font-semibold text-[#E5C158] tabular-nums leading-tight">
                {formatNaira(totalAmount, hasStartingPriceItem)}
              </p>
            </div>

            <button
              type="button"
              onClick={onOpen}
              className="px-5 py-2 bg-[#D4AF37] text-[#0A0908] text-xs sm:text-sm font-semibold hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Table Tab
            </button>
          </div>
        </div>
      ) : null}

      {/* Slide-Over Table Tab & Bill Estimator Drawer */}
      {isOpen ? (
        <div
          className="print-hide fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="ABA Villa Table Tab and Bill Estimator"
        >
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onClose}
          />

          <div className="relative w-full max-w-md bg-[#0A0908] border-l border-[#D4AF37]/25 h-full flex flex-col z-10">
            {/* Drawer Header */}
            <div className="px-6 py-5 border-b border-[#D4AF37]/20 flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl font-semibold text-[#F7F3EA]">
                  Your Table Tab
                </h2>
                <p className="text-xs text-[#A89F91] mt-0.5">
                  Estimate your bill and share with your ABA Villa server
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close table tab"
                className="w-10 h-10 flex items-center justify-center text-[#A89F91] hover:text-[#F7F3EA] border border-[#D4AF37]/15 hover:border-[#D4AF37]/40 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Zone & Table Info */}
            <div className="px-6 py-4 bg-[#141210] border-b border-[#D4AF37]/15 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <span className="text-xs text-[#A89F91]">Pricing Zone</span>
                <div className="inline-flex border border-[#D4AF37]/25 bg-[#0A0908] p-0.5">
                  <button
                    type="button"
                    onClick={() => onZoneChange('regular')}
                    className={`px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      zone === 'regular'
                        ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                        : 'text-[#A89F91] hover:text-[#F7F3EA]'
                    }`}
                  >
                    Regular
                  </button>
                  <button
                    type="button"
                    onClick={() => onZoneChange('vip')}
                    className={`px-3 py-1 text-xs font-medium cursor-pointer transition-colors ${
                      zone === 'vip'
                        ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                        : 'text-[#A89F91] hover:text-[#F7F3EA]'
                    }`}
                  >
                    VIP
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="guest-table-input"
                  className="block text-xs text-[#A89F91] mb-1"
                >
                  Table or Cabana (optional)
                </label>
                <input
                  id="guest-table-input"
                  type="text"
                  maxLength={40}
                  value={tableLabel}
                  onChange={(e) => onTableLabelChange(e.target.value)}
                  placeholder="e.g., Table 4 or VIP Cabana 2"
                  className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] placeholder:text-[#756E64] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>

            {/* Itemized List */}
            <div className="flex-1 overflow-y-auto px-6 py-4">
              {lineItems.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="font-display text-2xl text-[#F7F3EA] mb-2">
                    Your tab is empty
                  </p>
                  <p className="text-sm text-[#A89F91] max-w-xs mx-auto leading-relaxed">
                    Tap the + button next to any dish or drink on the menu to
                    build your estimate.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#D4AF37]/12">
                  {lineItems.map(({ item, qty, unitPrice, subtotal }) => (
                    <div
                      key={item.id}
                      className="py-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-[#F7F3EA] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#A89F91] tabular-nums mt-0.5">
                          {formatNaira(unitPrice, item.isStartingPrice)} each
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="inline-flex items-center border border-[#D4AF37]/30 bg-[#141210]">
                          <button
                            type="button"
                            onClick={() => onDecrement(item.id)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#F7F3EA] hover:bg-[#D4AF37]/20 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-6 text-center text-xs font-semibold tabular-nums">
                            {qty}
                          </span>
                          <button
                            type="button"
                            onClick={() => onIncrement(item.id)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="w-8 h-8 flex items-center justify-center text-[#0A0908] bg-[#D4AF37] hover:bg-[#E5C158] cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <span className="w-20 text-right text-sm font-semibold text-[#E5C158] tabular-nums">
                          {formatNaira(subtotal, item.isStartingPrice)}
                        </span>
                      </div>
                    </div>
                  ))}

                  <div className="pt-4">
                    <label
                      htmlFor="guest-order-notes"
                      className="block text-xs text-[#A89F91] mb-1.5"
                    >
                      Special Request for Server (optional)
                    </label>
                    <textarea
                      id="guest-order-notes"
                      rows={2}
                      maxLength={180}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g., Extra spicy suya, ice bucket, chilled glasses..."
                      className="w-full p-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] placeholder:text-[#756E64] focus:outline-none focus:border-[#D4AF37] resize-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Drawer Footer */}
            {lineItems.length > 0 ? (
              <div className="px-6 py-5 bg-[#141210] border-t border-[#D4AF37]/25 space-y-4">
                <div className="flex items-baseline justify-between">
                  <div>
                    <p className="text-xs text-[#A89F91]">
                      Estimated {zone === 'vip' ? 'VIP' : 'Regular'} Total
                    </p>
                    {hasStartingPriceItem ? (
                      <p className="text-[11px] text-[#A89F91] mt-0.5">
                        *Includes starting-price grill item
                      </p>
                    ) : null}
                  </div>
                  <p className="font-display text-3xl font-semibold text-[#E5C158] tabular-nums">
                    {formatNaira(totalAmount, hasStartingPriceItem)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyOrder}
                    className="flex-1 h-11 px-4 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Order Summary Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copy Order for Server</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={onClear}
                    aria-label="Clear table tab"
                    className="h-11 px-3.5 border border-[#D4AF37]/25 text-[#A89F91] hover:text-[#F7F3EA] hover:border-[#D4AF37]/50 transition-colors inline-flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </>
  );
}
