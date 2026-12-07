import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { GuestMenuView } from './components/GuestMenuView';
import { TableTabDrawer } from './components/TableTabDrawer';
import { QrGeneratorView } from './components/QrGeneratorView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { DEFAULT_MENU_ITEMS } from './data/defaultCatalog';
import {
  auth,
  subscribeToPublicMenu,
  subscribeToVenueSettings,
  verifyUserIsAdmin,
} from './lib/firebase';
import {
  AppView,
  DEFAULT_VENUE_SETTINGS,
  MenuItem,
  MenuZone,
  VenueSettings,
} from './types/menu';

const TAB_STORAGE_KEY = 'aba_villa_table_tab_v1';

function readInitialUrlParams(): {
  zone: MenuZone;
  table: string;
  view: AppView;
} {
  if (typeof window === 'undefined') {
    return { zone: 'regular', table: '', view: 'menu' };
  }
  const params = new URLSearchParams(window.location.search);
  const rawZone = params.get('zone')?.toLowerCase();
  const zone: MenuZone = rawZone === 'vip' ? 'vip' : 'regular';
  const table = (params.get('table') || '').slice(0, 40);

  const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
  const rawView = params.get('view')?.toLowerCase();
  let view: AppView = 'menu';
  if (rawView === 'qr' || pathname.endsWith('/qr')) {
    view = 'qr';
  } else if (rawView === 'admin' || pathname.endsWith('/admin')) {
    view = 'admin';
  }
  return { zone, table, view };
}

function loadSavedTab(): Record<string, number> {
  try {
    const raw = window.localStorage.getItem(TAB_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object') {
      const clean: Record<string, number> = {};
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'number' && v > 0 && Number.isFinite(v)) {
          clean[k] = Math.min(99, Math.floor(v));
        }
      }
      return clean;
    }
  } catch {
    // Ignore storage read errors
  }
  return {};
}

function AbaVillaApp() {
  const initial = useMemo(() => readInitialUrlParams(), []);

  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [zone, setZone] = useState<MenuZone>(initial.zone);
  const [tableLabel, setTableLabel] = useState<string>(initial.table);
  const [tabOpen, setTabOpen] = useState(false);
  const [tabQuantities, setTabQuantities] = useState<Record<string, number>>(
    () => loadSavedTab(),
  );

  const [menuItems, setMenuItems] = useState<MenuItem[]>(DEFAULT_MENU_ITEMS);
  const [menuLoading, setMenuLoading] = useState(true);
  const [fromCloud, setFromCloud] = useState(false);
  const [venueSettings, setVenueSettings] = useState<VenueSettings>(
    DEFAULT_VENUE_SETTINGS,
  );

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const handlePopState = () => {
      const next = readInitialUrlParams();
      setZone(next.zone);
      setTableLabel(next.table);
      setActiveView(next.view);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Persist guest table tab locally
  useEffect(() => {
    try {
      window.localStorage.setItem(
        TAB_STORAGE_KEY,
        JSON.stringify(tabQuantities),
      );
    } catch {
      // Ignore storage write errors
    }
  }, [tabQuantities]);

  // Sync zone & table parameters to browser URL cleanly
  const syncUrlParams = useCallback(
    (nextZone: MenuZone, nextTable: string, nextView: AppView) => {
      if (typeof window === 'undefined') return;
      const params = new URLSearchParams();
      params.set('zone', nextZone);
      if (nextTable.trim()) params.set('table', nextTable.trim());
      if (nextView !== 'menu') params.set('view', nextView);
      const nextUrl = `/?${params.toString()}`;
      window.history.replaceState(null, '', nextUrl);
    },
    [],
  );

  const handleZoneChange = useCallback(
    (nextZone: MenuZone) => {
      setZone(nextZone);
      syncUrlParams(nextZone, tableLabel, activeView);
    },
    [activeView, syncUrlParams, tableLabel],
  );

  const handleNavigate = useCallback(
    (nextView: AppView) => {
      setActiveView(nextView);
      syncUrlParams(zone, tableLabel, nextView);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [syncUrlParams, tableLabel, zone],
  );

  const handleTestScanLink = useCallback(
    (targetZone: MenuZone, targetTable: string) => {
      setZone(targetZone);
      setTableLabel(targetTable);
      setActiveView('menu');
      syncUrlParams(targetZone, targetTable, 'menu');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      showToast(
        `Opened ${targetZone === 'vip' ? 'VIP' : 'Regular'} Menu${
          targetTable ? ` for ${targetTable}` : ''
        }`,
      );
    },
    [showToast, syncUrlParams],
  );

  // Live Firestore public menu & venue settings listeners
  useEffect(() => {
    const unsubMenu = subscribeToPublicMenu(
      (items, isCloudSource) => {
        setMenuItems(items);
        setFromCloud(isCloudSource);
        setMenuLoading(false);
      },
      (err) => {
        console.error('Menu sync warning:', err);
        setMenuItems(DEFAULT_MENU_ITEMS);
        setFromCloud(false);
        setMenuLoading(false);
      },
    );

    const unsubSettings = subscribeToVenueSettings(
      (settings) => {
        setVenueSettings(settings);
      },
      (err) => {
        console.error('Venue settings sync warning:', err);
      },
    );

    return () => {
      unsubMenu();
      unsubSettings();
    };
  }, []);

  // Firebase Auth & Admin verification listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!currentUser) {
        setIsAdmin(false);
        return;
      }
      void verifyUserIsAdmin(currentUser)
        .then((allowed) => setIsAdmin(allowed))
        .catch(() => setIsAdmin(false));
    });
    return unsub;
  }, []);

  const handleIncrementItem = useCallback((itemId: string) => {
    setTabQuantities((prev) => ({
      ...prev,
      [itemId]: Math.min(99, (prev[itemId] || 0) + 1),
    }));
  }, []);

  const handleDecrementItem = useCallback((itemId: string) => {
    setTabQuantities((prev) => {
      const current = prev[itemId] || 0;
      if (current <= 1) {
        const next = { ...prev };
        delete next[itemId];
        return next;
      }
      return { ...prev, [itemId]: current - 1 };
    });
  }, []);

  const handleClearTab = useCallback(() => {
    setTabQuantities({});
    showToast('Table tab cleared.');
  }, [showToast]);

  const tabItemCount = useMemo(
    () =>
      menuItems.reduce((sum, item) => sum + (tabQuantities[item.id] || 0), 0),
    [menuItems, tabQuantities],
  );

  return (
    <div className="min-h-screen bg-[#0A0908] text-[#F7F3EA]">
      <Navbar
        activeView={activeView}
        onNavigate={handleNavigate}
        tabItemCount={tabItemCount}
        onOpenTab={() => setTabOpen(true)}
      />

      <main>
        {activeView === 'menu' ? (
          <GuestMenuView
            items={menuItems}
            loading={menuLoading}
            zone={zone}
            tableLabel={tableLabel}
            settings={venueSettings}
            tabQuantities={tabQuantities}
            onZoneChange={handleZoneChange}
            onIncrementItem={handleIncrementItem}
            onDecrementItem={handleDecrementItem}
            onOpenTab={() => setTabOpen(true)}
          />
        ) : activeView === 'qr' ? (
          <QrGeneratorView onTestScanLink={handleTestScanLink} />
        ) : (
          <AdminDashboardView
            user={user}
            authReady={authReady}
            isAdmin={isAdmin}
            items={menuItems}
            fromCloud={fromCloud}
            settings={venueSettings}
            onNotify={showToast}
          />
        )}
      </main>

      <TableTabDrawer
        isOpen={tabOpen}
        onClose={() => setTabOpen(false)}
        showStickyBar={activeView === 'menu'}
        onOpen={() => setTabOpen(true)}
        zone={zone}
        onZoneChange={handleZoneChange}
        tableLabel={tableLabel}
        onTableLabelChange={setTableLabel}
        items={menuItems}
        quantities={tabQuantities}
        onIncrement={handleIncrementItem}
        onDecrement={handleDecrementItem}
        onClear={handleClearTab}
      />

      {/* Quiet Toast Feedback */}
      {toastMessage ? (
        <div
          role="status"
          aria-live="polite"
          className="print-hide fixed bottom-20 left-1/2 -translate-x-1/2 z-50 bg-[#1C1916] border border-[#D4AF37]/50 px-5 py-2.5 text-xs sm:text-sm text-[#F7F3EA] shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AbaVillaApp />
    </ErrorBoundary>
  );
}
