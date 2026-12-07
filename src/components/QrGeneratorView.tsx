import { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Printer,
  QrCode,
} from 'lucide-react';
import { MenuZone } from '../types/menu';

interface QrGeneratorViewProps {
  onTestScanLink: (zone: MenuZone, tableLabel: string) => void;
}

type QrBatchMode = 'zones' | 'tables';
type PrintTheme = 'obsidian' | 'ivory';

interface QrCardSpec {
  id: string;
  zone: MenuZone;
  tableLabel: string;
  title: string;
  subtitle: string;
  url: string;
}

function buildMenuUrl(baseUrl: string, zone: MenuZone, tableLabel?: string): string {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('zone', zone);
  if (tableLabel && tableLabel.trim()) {
    params.set('table', tableLabel.trim());
  }
  return `${cleanBase}/?${params.toString()}`;
}

export function QrGeneratorView({ onTestScanLink }: QrGeneratorViewProps) {
  const [baseUrl, setBaseUrl] = useState(() =>
    typeof window !== 'undefined' ? window.location.origin : '',
  );
  const [mode, setMode] = useState<QrBatchMode>('zones');
  const [zone, setZone] = useState<MenuZone>('regular');
  const [prefix, setPrefix] = useState('Table');
  const [startNumber, setStartNumber] = useState(1);
  const [endNumber, setEndNumber] = useState(6);
  const [printTheme, setPrintTheme] = useState<PrintTheme>('obsidian');
  const [qrDataUrls, setQrDataUrls] = useState<Record<string, string>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const cards = useMemo<QrCardSpec[]>(() => {
    const safeBase = baseUrl.trim() || window.location.origin;
    if (mode === 'zones') {
      return [
        {
          id: 'zone-regular',
          zone: 'regular',
          tableLabel: '',
          title: 'Regular Lounge Menu',
          subtitle: 'Scan for dining, grill & bar menu',
          url: buildMenuUrl(safeBase, 'regular'),
        },
        {
          id: 'zone-vip',
          zone: 'vip',
          tableLabel: '',
          title: 'VIP Lounge Menu',
          subtitle: 'Scan for VIP bottle service & grill',
          url: buildMenuUrl(safeBase, 'vip'),
        },
      ];
    }

    const clampedStart = Math.max(1, Math.min(99, Math.floor(startNumber) || 1));
    const clampedEnd = Math.max(
      clampedStart,
      Math.min(clampedStart + 19, Math.floor(endNumber) || clampedStart),
    );
    const cleanPrefix =
      prefix.trim() || (zone === 'vip' ? 'VIP Cabana' : 'Table');

    const result: QrCardSpec[] = [];
    for (let num = clampedStart; num <= clampedEnd; num++) {
      const label = `${cleanPrefix} ${num}`;
      result.push({
        id: `${zone}-${num}`,
        zone,
        tableLabel: label,
        title: zone === 'vip' ? 'VIP Lounge Menu' : 'Regular Lounge Menu',
        subtitle: label,
        url: buildMenuUrl(safeBase, zone, label),
      });
    }
    return result;
  }, [baseUrl, mode, zone, prefix, startNumber, endNumber]);

  useEffect(() => {
    let active = true;
    const generateAll = async () => {
      const next: Record<string, string> = {};
      for (const card of cards) {
        try {
          next[card.id] = await QRCode.toDataURL(card.url, {
            width: 512,
            margin: 2,
            errorCorrectionLevel: 'H',
            color: {
              dark: '#0A0908',
              light: '#FFFFFF',
            },
          });
        } catch (err) {
          console.error('QR generation failed for', card.id, err);
        }
      }
      if (active) {
        setQrDataUrls(next);
      }
    };
    void generateAll();
    return () => {
      active = false;
    };
  }, [cards]);

  const handleCopyUrl = async (card: QrCardSpec) => {
    try {
      await navigator.clipboard.writeText(card.url);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = card.url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedId(card.id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDownloadCardPng = async (card: QrCardSpec) => {
    const qrSrc = qrDataUrls[card.id];
    if (!qrSrc) return;

    const canvas = document.createElement('canvas');
    canvas.width = 900;
    canvas.height = 1220;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isObsidian = printTheme === 'obsidian';

    // Card background
    ctx.fillStyle = isObsidian ? '#0A0908' : '#FAF7F0';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Outer & inner brushed gold frames
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, canvas.width - 72, canvas.height - 72);
    ctx.lineWidth = 2;
    ctx.strokeRect(52, 52, canvas.width - 104, canvas.height - 104);

    // Brand Title
    ctx.fillStyle = isObsidian ? '#D4AF37' : '#8A6D1C';
    ctx.font = '600 66px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('ABA VILLA', canvas.width / 2, 165);

    // Zone / Title
    ctx.fillStyle = isObsidian ? '#F7F3EA' : '#0A0908';
    ctx.font = '600 38px sans-serif';
    ctx.fillText(card.title, canvas.width / 2, 232);

    // Table label if present
    if (card.tableLabel) {
      ctx.fillStyle = isObsidian ? '#E5C158' : '#8A6D1C';
      ctx.font = '600 32px sans-serif';
      ctx.fillText(card.tableLabel, canvas.width / 2, 286);
    }

    // White QR Backing Square
    const qrSize = 540;
    const qrX = (canvas.width - qrSize) / 2;
    const qrY = 340;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 3;
    ctx.strokeRect(qrX - 24, qrY - 24, qrSize + 48, qrSize + 48);

    const qrImg = new Image();
    qrImg.src = qrSrc;
    await new Promise<void>((resolve) => {
      qrImg.onload = () => resolve();
      qrImg.onerror = () => resolve();
    });
    ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

    // Scan Instruction
    ctx.fillStyle = isObsidian ? '#F7F3EA' : '#0A0908';
    ctx.font = '600 32px sans-serif';
    ctx.fillText('Scan with your phone camera', canvas.width / 2, 995);

    ctx.fillStyle = isObsidian ? '#A89F91' : '#575047';
    ctx.font = '400 24px sans-serif';
    ctx.fillText(
      'Great Food · Great Taste · Happy Customers!',
      canvas.width / 2,
      1060,
    );

    const link = document.createElement('a');
    const filename = `ABA-Villa-${card.zone}${
      card.tableLabel ? `-${card.tableLabel.replace(/\s+/g, '-')}` : ''
    }-QR.png`;
    link.download = filename;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12">
      {/* Header & Controls (hidden when printing) */}
      <div className="print-hide mb-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#D4AF37]/20">
          <div>
            <p className="text-xs text-[#D4AF37] mb-2">
              Table Tent & Signage Studio
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F7F3EA] leading-tight">
              Printable QR Codes
            </h1>
            <p className="text-sm text-[#A89F91] mt-2 max-w-2xl">
              Generate dedicated QR codes for Regular and VIP zones—or print a
              full batch of numbered table and cabana cards that automatically
              load the guest’s pricing tier and table label.
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Print Table Cards</span>
          </button>
        </div>

        {/* Configurator Bar */}
        <div className="mt-6 bg-[#141210] border border-[#D4AF37]/20 p-5 sm:p-6 space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Mode Switch */}
            <div>
              <span className="block text-xs text-[#A89F91] mb-2">
                QR Set Mode
              </span>
              <div className="grid grid-cols-2 p-1 bg-[#0A0908] border border-[#D4AF37]/20">
                <button
                  type="button"
                  onClick={() => setMode('zones')}
                  className={`py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    mode === 'zones'
                      ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                      : 'text-[#A89F91] hover:text-[#F7F3EA]'
                  }`}
                >
                  Regular & VIP Pair
                </button>
                <button
                  type="button"
                  onClick={() => setMode('tables')}
                  className={`py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    mode === 'tables'
                      ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                      : 'text-[#A89F91] hover:text-[#F7F3EA]'
                  }`}
                >
                  Numbered Tables
                </button>
              </div>
            </div>

            {/* Print Card Style */}
            <div>
              <span className="block text-xs text-[#A89F91] mb-2">
                Card Print Style
              </span>
              <div className="grid grid-cols-2 p-1 bg-[#0A0908] border border-[#D4AF37]/20">
                <button
                  type="button"
                  onClick={() => setPrintTheme('obsidian')}
                  className={`py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    printTheme === 'obsidian'
                      ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                      : 'text-[#A89F91] hover:text-[#F7F3EA]'
                  }`}
                >
                  Obsidian & Gold
                </button>
                <button
                  type="button"
                  onClick={() => setPrintTheme('ivory')}
                  className={`py-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                    printTheme === 'ivory'
                      ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                      : 'text-[#A89F91] hover:text-[#F7F3EA]'
                  }`}
                >
                  Ivory Ink-Saver
                </button>
              </div>
            </div>

            {/* Base URL */}
            <div>
              <label
                htmlFor="qr-base-url"
                className="block text-xs text-[#A89F91] mb-2"
              >
                Live Menu Website URL
              </label>
              <input
                id="qr-base-url"
                type="url"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                placeholder="https://abavilla-menu.com"
                className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          {/* Batch Table Options */}
          {mode === 'tables' ? (
            <div className="pt-5 border-t border-[#D4AF37]/15 grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div>
                <label
                  htmlFor="qr-table-zone"
                  className="block text-xs text-[#A89F91] mb-1.5"
                >
                  Pricing Tier
                </label>
                <select
                  id="qr-table-zone"
                  value={zone}
                  onChange={(e) => {
                    const nextZone = e.target.value as MenuZone;
                    setZone(nextZone);
                    if (prefix === 'Table' && nextZone === 'vip') {
                      setPrefix('VIP Cabana');
                    } else if (prefix === 'VIP Cabana' && nextZone === 'regular') {
                      setPrefix('Table');
                    }
                  }}
                  className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="regular">Regular Lounge</option>
                  <option value="vip">VIP Lounge</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="qr-table-prefix"
                  className="block text-xs text-[#A89F91] mb-1.5"
                >
                  Table / Cabana Label
                </label>
                <input
                  id="qr-table-prefix"
                  type="text"
                  maxLength={24}
                  value={prefix}
                  onChange={(e) => setPrefix(e.target.value)}
                  className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label
                  htmlFor="qr-start-num"
                  className="block text-xs text-[#A89F91] mb-1.5"
                >
                  From #
                </label>
                <input
                  id="qr-start-num"
                  type="number"
                  min={1}
                  max={99}
                  value={startNumber}
                  onChange={(e) => setStartNumber(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label
                  htmlFor="qr-end-num"
                  className="block text-xs text-[#A89F91] mb-1.5"
                >
                  To # (max 20 per sheet)
                </label>
                <input
                  id="qr-end-num"
                  type="number"
                  min={startNumber}
                  max={startNumber + 19}
                  value={endNumber}
                  onChange={(e) => setEndNumber(Number(e.target.value))}
                  className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Printable Table Tent Cards Grid */}
      <div
        className={`print-grid grid gap-6 ${
          cards.length <= 2
            ? 'grid-cols-1 md:grid-cols-2 max-w-4xl mx-auto'
            : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
        }`}
      >
        {cards.map((card) => {
          const isObsidian = printTheme === 'obsidian';
          const qrSrc = qrDataUrls[card.id];

          return (
            <div key={card.id} className="print-card flex flex-col">
              {/* Branded Table Tent Visual */}
              <div
                className={`p-7 sm:p-8 border-2 text-center flex flex-col items-center justify-between flex-1 ${
                  isObsidian
                    ? 'bg-[#0A0908] border-[#D4AF37]/60 text-[#F7F3EA]'
                    : 'bg-[#FAF7F0] border-[#B69128] text-[#0A0908]'
                }`}
              >
                <div className="w-full pb-4 border-b border-[#D4AF37]/30">
                  <p
                    className={`font-display text-3xl font-semibold tracking-[0.16em] ${
                      isObsidian ? 'text-[#D4AF37]' : 'text-[#8A6D1C]'
                    }`}
                  >
                    ABA VILLA
                  </p>
                  <p className="text-sm font-semibold mt-1.5">{card.title}</p>
                  {card.tableLabel ? (
                    <p
                      className={`text-sm font-semibold mt-1 ${
                        isObsidian ? 'text-[#E5C158]' : 'text-[#8A6D1C]'
                      }`}
                    >
                      {card.tableLabel}
                    </p>
                  ) : null}
                </div>

                <div className="my-6 p-3 bg-white border border-[#D4AF37]/60 inline-flex items-center justify-center">
                  {qrSrc ? (
                    <img
                      src={qrSrc}
                      alt={`QR code for ABA Villa ${card.title} ${card.tableLabel}`}
                      className="w-44 h-44 sm:w-48 sm:h-48 block"
                    />
                  ) : (
                    <div className="w-44 h-44 flex items-center justify-center text-[#0A0908]/40">
                      <QrCode className="w-10 h-10" />
                    </div>
                  )}
                </div>

                <div>
                  <p className="text-xs sm:text-sm font-semibold">
                    Scan with your phone camera
                  </p>
                  <p
                    className={`text-xs mt-1 ${
                      isObsidian ? 'text-[#A89F91]' : 'text-[#575047]'
                    }`}
                  >
                    Great Food · Great Taste · Happy Customers!
                  </p>
                </div>
              </div>

              {/* Card Action Strip (hidden in print) */}
              <div className="print-hide bg-[#141210] border-x border-b border-[#D4AF37]/20 p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadCardPng(card)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#D4AF37] text-[#0A0908] hover:bg-[#E5C158] transition-colors cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>PNG Card</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyUrl(card)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-[#D4AF37]/25 text-[#F7F3EA] hover:border-[#D4AF37] transition-colors cursor-pointer"
                  >
                    {copiedId === card.id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy Link</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => onTestScanLink(card.zone, card.tableLabel)}
                  className="inline-flex items-center gap-1 text-xs text-[#D4AF37] hover:text-[#E5C158] transition-colors cursor-pointer px-1.5 py-1"
                >
                  <span>Preview</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
