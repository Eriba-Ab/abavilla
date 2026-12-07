import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  CloudUpload,
  LogIn,
  LogOut,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import {
  MENU_CATEGORIES,
  MenuCategoryId,
  MenuItem,
  VenueSettings,
  formatNaira,
  getCategoryLabel,
} from '../types/menu';
import {
  MenuItemInput,
  PRIMARY_OWNER_EMAIL,
  createMenuItem,
  deleteMenuItem,
  saveVenueSettings,
  seedDefaultCatalog,
  signInStaffWithGoogle,
  signOutStaff,
  toggleMenuItemAvailability,
  updateMenuItem,
} from '../lib/firebase';

interface AdminDashboardViewProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  items: MenuItem[];
  fromCloud: boolean;
  settings: VenueSettings;
  onNotify: (message: string) => void;
}

type StockFilter = 'all' | 'available' | 'unavailable';

interface EditorState {
  mode: 'create' | 'edit';
  itemId?: string;
  name: string;
  category: MenuCategoryId;
  regularPrice: string;
  vipPrice: string;
  isStartingPrice: boolean;
  available: boolean;
  featured: boolean;
  sortOrder: string;
}

const EMPTY_EDITOR: EditorState = {
  mode: 'create',
  name: '',
  category: 'food',
  regularPrice: '',
  vipPrice: '',
  isStartingPrice: false,
  available: true,
  featured: false,
  sortOrder: '100',
};

export function AdminDashboardView({
  user,
  authReady,
  isAdmin,
  items,
  fromCloud,
  settings,
  onNotify,
}: AdminDashboardViewProps) {
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MenuCategoryId | 'all'>(
    'all',
  );
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');

  const [editor, setEditor] = useState<EditorState | null>(null);
  const [savingItem, setSavingItem] = useState(false);
  const [editorError, setEditorError] = useState('');
  const [busyItemId, setBusyItemId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [seeding, setSeeding] = useState(false);
  const [seedProgress, setSeedProgress] = useState({ written: 0, total: 128 });

  const [noticeDraft, setNoticeDraft] = useState(settings.announcement);
  const [hoursDraft, setHoursDraft] = useState(settings.serviceHours);
  const [taglineDraft, setTaglineDraft] = useState(settings.tagline);
  const [savingSettings, setSavingSettings] = useState(false);
  const [settingsSyncedOnce, setSettingsSyncedOnce] = useState(false);

  if (!settingsSyncedOnce && (settings.announcement || settings.serviceHours)) {
    setNoticeDraft(settings.announcement);
    setHoursDraft(settings.serviceHours);
    setTaglineDraft(settings.tagline);
    setSettingsSyncedOnce(true);
  }

  const stats = useMemo(() => {
    const availableCount = items.filter((i) => i.available).length;
    return {
      total: items.length,
      available: availableCount,
      unavailable: items.length - availableCount,
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) {
        return false;
      }
      if (stockFilter === 'available' && !item.available) return false;
      if (stockFilter === 'unavailable' && item.available) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        getCategoryLabel(item.category).toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, stockFilter]);

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signInStaffWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Sign-in was cancelled or blocked. Please try again.',
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSeedCloudCatalog = async () => {
    setSeeding(true);
    setSeedProgress({ written: 0, total: 128 });
    try {
      await seedDefaultCatalog((written, total) => {
        setSeedProgress({ written, total });
      });
      onNotify('All 128 ABA Villa menu items synced to live Firestore database.');
    } catch (err) {
      onNotify(
        err instanceof Error
          ? `Sync failed: ${err.message}`
          : 'Unable to sync catalog.',
      );
    } finally {
      setSeeding(false);
    }
  };

  const handleToggleStock = async (item: MenuItem) => {
    if (!fromCloud) {
      onNotify('Click "Sync 128 PDF Items to Cloud" first to enable live edits.');
      return;
    }
    setBusyItemId(item.id);
    try {
      await toggleMenuItemAvailability(item.id, !item.available);
      onNotify(
        `${item.name} marked ${!item.available ? 'In Stock' : 'Sold Out'}.`,
      );
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to update availability.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleOpenCreate = () => {
    setEditorError('');
    setEditor({
      ...EMPTY_EDITOR,
      sortOrder: String(items.length + 1),
    });
  };

  const handleOpenEdit = (item: MenuItem) => {
    setEditorError('');
    setEditor({
      mode: 'edit',
      itemId: item.id,
      name: item.name,
      category: item.category,
      regularPrice: String(item.regularPrice),
      vipPrice: String(item.vipPrice),
      isStartingPrice: item.isStartingPrice,
      available: item.available,
      featured: item.featured,
      sortOrder: String(item.sortOrder),
    });
  };

  const handleSaveEditor = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editor) return;

    const trimmedName = editor.name.trim();
    const regularNum = Number(editor.regularPrice);
    const vipNum = Number(editor.vipPrice);
    const sortNum = Number(editor.sortOrder);

    if (!trimmedName || trimmedName.length > 80) {
      setEditorError('Item name must be between 1 and 80 characters.');
      return;
    }
    if (!Number.isFinite(regularNum) || regularNum < 0) {
      setEditorError('Regular price must be a valid non-negative Naira amount.');
      return;
    }
    if (!Number.isFinite(vipNum) || vipNum < 0) {
      setEditorError('VIP price must be a valid non-negative Naira amount.');
      return;
    }

    const payload: MenuItemInput = {
      name: trimmedName,
      category: editor.category,
      regularPrice: regularNum,
      vipPrice: vipNum,
      isStartingPrice: editor.isStartingPrice,
      available: editor.available,
      featured: editor.featured,
      sortOrder: Number.isFinite(sortNum) && sortNum >= 0 ? sortNum : 100,
    };

    setSavingItem(true);
    setEditorError('');
    try {
      if (editor.mode === 'create') {
        await createMenuItem(payload);
        onNotify(`Added "${trimmedName}" to live menu.`);
      } else if (editor.itemId) {
        if (!fromCloud) {
          setEditorError(
            'Sync the default catalog to Cloud first before editing baseline items.',
          );
          setSavingItem(false);
          return;
        }
        await updateMenuItem(editor.itemId, payload);
        onNotify(`Updated "${trimmedName}".`);
      }
      setEditor(null);
    } catch (err) {
      setEditorError(
        err instanceof Error ? err.message : 'Unable to save menu item.',
      );
    } finally {
      setSavingItem(false);
    }
  };

  const handleDeleteItem = async (item: MenuItem) => {
    if (!fromCloud) {
      onNotify('Sync catalog to Cloud before deleting items.');
      return;
    }
    setBusyItemId(item.id);
    try {
      await deleteMenuItem(item.id);
      setConfirmDeleteId(null);
      onNotify(`Removed "${item.name}" from menu.`);
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to delete menu item.',
      );
    } finally {
      setBusyItemId(null);
    }
  };

  const handleSaveVenueSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveVenueSettings({
        resortName: settings.resortName || 'ABA VILLA',
        tagline: taglineDraft.trim() || settings.tagline,
        announcement: noticeDraft.trim(),
        serviceHours: hoursDraft.trim() || settings.serviceHours,
      });
      onNotify('Resort settings & guest notice updated live.');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Failed to save resort settings.',
      );
    } finally {
      setSavingSettings(false);
    }
  };

  // Loading auth state
  if (!authReady) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-20 text-center">
        <p className="text-sm text-[#A89F91]">Verifying staff session...</p>
      </div>
    );
  }

  // Unauthenticated Gate
  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-[#141210] border border-[#D4AF37]/25 p-8 sm:p-10 text-center">
          <ShieldCheck
            className="w-8 h-8 text-[#D4AF37] mx-auto mb-4"
            aria-hidden="true"
          />
          <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#F7F3EA] mb-3">
            ABA Villa Staff Admin
          </h1>
          <p className="text-sm text-[#A89F91] leading-relaxed mb-7">
            Sign in with your authorized Google account to update Regular and
            VIP prices, toggle sold-out items, or publish live resort notices.
          </p>

          {authError ? (
            <p className="text-xs text-[#E07A5F] mb-4">{authError}</p>
          ) : null}

          <button
            type="button"
            disabled={authBusy}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 px-5 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>{authBusy ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          <p className="text-xs text-[#756E64] mt-5">
            Authorized owner account: {PRIMARY_OWNER_EMAIL}
          </p>
        </div>
      </div>
    );
  }

  // Signed-in but not an authorized Admin
  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="bg-[#141210] border border-[#D4AF37]/25 p-8 text-center">
          <h1 className="font-display text-3xl font-semibold text-[#F7F3EA] mb-3">
            Staff Access Required
          </h1>
          <p className="text-sm text-[#A89F91] leading-relaxed mb-4">
            You are signed in as{' '}
            <span className="text-[#F7F3EA] font-medium">{user.email}</span>,
            which is not currently listed as an ABA Villa menu administrator.
          </p>
          <p className="text-xs text-[#756E64] mb-7">
            Please sign in with the authorized resort manager account (
            {PRIMARY_OWNER_EMAIL}).
          </p>
          <button
            type="button"
            onClick={() => void signOutStaff()}
            className="px-5 py-2.5 border border-[#D4AF37]/35 text-sm text-[#F7F3EA] hover:border-[#D4AF37] transition-colors inline-flex items-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out & switch account</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 sm:py-12 space-y-8">
      {/* Admin Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-6 border-b border-[#D4AF37]/20">
        <div>
          <p className="text-xs text-[#D4AF37] mb-1.5">
            Live Cloud Menu Manager · {user.email}
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#F7F3EA]">
            Menu & Pricing Admin
          </h1>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#A89F91] mt-2 tabular-nums">
            <span>{stats.total} total items</span>
            <span aria-hidden="true">·</span>
            <span className="text-[#F7F3EA]">{stats.available} in stock</span>
            <span aria-hidden="true">·</span>
            <span className={stats.unavailable > 0 ? 'text-[#E07A5F]' : ''}>
              {stats.unavailable} sold out
            </span>
            <span aria-hidden="true">·</span>
            <span className="text-[#D4AF37]">
              {fromCloud ? 'Cloud Firestore Live' : 'Local PDF Baseline'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleOpenCreate}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D4AF37] text-[#0A0908] text-xs sm:text-sm font-semibold hover:bg-[#E5C158] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Add Item</span>
          </button>

          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedCloudCatalog()}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#D4AF37]/35 text-xs sm:text-sm font-medium text-[#F7F3EA] hover:border-[#D4AF37] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <CloudUpload className="w-4 h-4 text-[#D4AF37]" />
            <span>
              {seeding
                ? `Syncing ${seedProgress.written}/${seedProgress.total}...`
                : fromCloud
                  ? 'Reset Default PDF Menu'
                  : 'Sync 128 PDF Items to Cloud'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => void signOutStaff()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs sm:text-sm text-[#A89F91] hover:text-[#F7F3EA] transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* First-Time Cloud Initialization Banner */}
      {!fromCloud ? (
        <div className="bg-[#141210] border border-[#D4AF37]/40 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[#F7F3EA]">
              Initialize your live Firestore database
            </p>
            <p className="text-xs sm:text-sm text-[#A89F91] mt-1">
              Guests currently see the built-in 128-item PDF catalog. Click
              “Sync 128 PDF Items to Cloud” once to publish all Regular and VIP
              items to Firestore so your stock toggles and price edits appear
              live on every phone.
            </p>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={() => void handleSeedCloudCatalog()}
            className="px-5 py-2.5 bg-[#D4AF37] text-[#0A0908] text-xs sm:text-sm font-semibold hover:bg-[#E5C158] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {seeding
              ? `Publishing (${seedProgress.written}/${seedProgress.total})`
              : 'Publish Catalog Now'}
          </button>
        </div>
      ) : null}

      {/* Resort Service Notice & Hours */}
      <form
        onSubmit={(e) => void handleSaveVenueSettings(e)}
        className="bg-[#141210] border border-[#D4AF37]/15 p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-4 mb-4">
          <h2 className="font-display text-2xl font-semibold text-[#F7F3EA]">
            Resort Banner & Service Hours
          </h2>
          <button
            type="submit"
            disabled={savingSettings}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D4AF37] text-[#0A0908] text-xs font-semibold hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{savingSettings ? 'Saving...' : 'Save Banner'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label
              htmlFor="admin-notice"
              className="block text-xs text-[#A89F91] mb-1.5"
            >
              Guest Notice (optional, leave blank to hide)
            </label>
            <input
              id="admin-notice"
              type="text"
              maxLength={200}
              value={noticeDraft}
              onChange={(e) => setNoticeDraft(e.target.value)}
              placeholder="e.g., Live Fish Barbecue Grill open from 5:00 PM"
              className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] placeholder:text-[#756E64] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-hours"
              className="block text-xs text-[#A89F91] mb-1.5"
            >
              Service Hours
            </label>
            <input
              id="admin-hours"
              type="text"
              maxLength={100}
              value={hoursDraft}
              onChange={(e) => setHoursDraft(e.target.value)}
              className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label
              htmlFor="admin-tagline"
              className="block text-xs text-[#A89F91] mb-1.5"
            >
              Resort Tagline
            </label>
            <input
              id="admin-tagline"
              type="text"
              maxLength={140}
              value={taglineDraft}
              onChange={(e) => setTaglineDraft(e.target.value)}
              className="w-full h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
            />
          </div>
        </div>
      </form>

      {/* Catalog Filters */}
      <div className="bg-[#141210] border border-[#D4AF37]/15 p-4 sm:p-5 flex flex-col md:flex-row gap-4">
        <div className="relative flex-1">
          <Search
            className="w-4 h-4 text-[#A89F91] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter catalog by name or category..."
            className="w-full h-10 pl-10 pr-4 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] placeholder:text-[#756E64] focus:outline-none focus:border-[#D4AF37]"
          />
        </div>

        <select
          aria-label="Filter by category"
          value={categoryFilter}
          onChange={(e) =>
            setCategoryFilter(e.target.value as MenuCategoryId | 'all')
          }
          className="h-10 px-3 bg-[#0A0908] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
        >
          <option value="all">All Categories</option>
          {MENU_CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>

        <div className="inline-flex p-0.5 bg-[#0A0908] border border-[#D4AF37]/20 shrink-0">
          {(['all', 'available', 'unavailable'] as StockFilter[]).map((sf) => (
            <button
              key={sf}
              type="button"
              onClick={() => setStockFilter(sf)}
              className={`px-3 py-1.5 text-xs font-medium capitalize transition-colors cursor-pointer ${
                stockFilter === sf
                  ? 'bg-[#D4AF37] text-[#0A0908] font-semibold'
                  : 'text-[#A89F91] hover:text-[#F7F3EA]'
              }`}
            >
              {sf === 'unavailable' ? 'Sold Out' : sf}
            </button>
          ))}
        </div>
      </div>

      {/* Live Menu Table */}
      <div className="bg-[#141210] border border-[#D4AF37]/15 overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#D4AF37]/25 text-xs text-[#A89F91]">
              <th className="py-3.5 px-4 font-medium">Item</th>
              <th className="py-3.5 px-4 font-medium">Category</th>
              <th className="py-3.5 px-4 font-medium text-right">Regular</th>
              <th className="py-3.5 px-4 font-medium text-right">VIP</th>
              <th className="py-3.5 px-4 font-medium text-center">Stock</th>
              <th className="py-3.5 px-4 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#D4AF37]/10 text-sm">
            {filteredItems.map((item) => {
              const isBusy = busyItemId === item.id;
              const isConfirmingDelete = confirmDeleteId === item.id;

              return (
                <tr
                  key={item.id}
                  className="hover:bg-[#1C1916]/60 transition-colors"
                >
                  <td className="py-3.5 px-4">
                    <p
                      className={`font-medium ${
                        item.available
                          ? 'text-[#F7F3EA]'
                          : 'text-[#A89F91] line-through'
                      }`}
                    >
                      {item.name}
                    </p>
                    {item.featured ? (
                      <span className="text-xs text-[#D4AF37]">
                        House favorite
                      </span>
                    ) : null}
                  </td>

                  <td className="py-3.5 px-4 text-xs text-[#A89F91] whitespace-nowrap">
                    {getCategoryLabel(item.category)}
                  </td>

                  <td className="py-3.5 px-4 text-right tabular-nums text-[#F7F3EA] whitespace-nowrap">
                    {formatNaira(item.regularPrice, item.isStartingPrice)}
                  </td>

                  <td className="py-3.5 px-4 text-right tabular-nums text-[#E5C158] font-medium whitespace-nowrap">
                    {formatNaira(item.vipPrice, item.isStartingPrice)}
                  </td>

                  <td className="py-3.5 px-4 text-center">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleStock(item)}
                      className={`px-3 py-1 text-xs font-medium border transition-colors whitespace-nowrap cursor-pointer ${
                        item.available
                          ? 'border-[#D4AF37]/30 text-[#F7F3EA] hover:border-[#D4AF37]'
                          : 'border-[#E07A5F]/50 text-[#E07A5F] hover:border-[#E07A5F]'
                      }`}
                    >
                      {isBusy
                        ? '...'
                        : item.available
                          ? 'In Stock'
                          : 'Sold Out'}
                    </button>
                  </td>

                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {isConfirmingDelete ? (
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDeleteItem(item)}
                          className="px-2.5 py-1 text-xs font-semibold bg-[#E07A5F] text-[#0A0908] cursor-pointer"
                        >
                          Confirm
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs text-[#A89F91] hover:text-[#F7F3EA] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(item)}
                          aria-label={`Edit ${item.name}`}
                          className="p-2 text-[#A89F91] hover:text-[#D4AF37] transition-colors cursor-pointer"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="p-2 text-[#A89F91] hover:text-[#E07A5F] transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {filteredItems.length === 0 ? (
          <div className="py-12 text-center text-sm text-[#A89F91]">
            No items match your current filter.
          </div>
        ) : null}
      </div>

      {/* Add / Edit Item Modal */}
      {editor ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editor.mode === 'create' ? 'Add Menu Item' : 'Edit Menu Item'}
        >
          <div
            className="fixed inset-0 bg-black/75 backdrop-blur-xs"
            onClick={() => setEditor(null)}
          />
          <form
            onSubmit={(e) => void handleSaveEditor(e)}
            className="relative z-10 w-full max-w-lg bg-[#0A0908] border border-[#D4AF37]/30 p-6 sm:p-7 space-y-5"
          >
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-[#D4AF37]/15">
              <h2 className="font-display text-2xl font-semibold text-[#F7F3EA]">
                {editor.mode === 'create' ? 'Add Menu Item' : 'Edit Menu Item'}
              </h2>
              <button
                type="button"
                onClick={() => setEditor(null)}
                aria-label="Close editor"
                className="p-1.5 text-[#A89F91] hover:text-[#F7F3EA] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {editorError ? (
              <p className="text-xs text-[#E07A5F]">{editorError}</p>
            ) : null}

            <div className="space-y-4">
              <div>
                <label
                  htmlFor="item-name-input"
                  className="block text-xs text-[#A89F91] mb-1.5"
                >
                  Item Name
                </label>
                <input
                  id="item-name-input"
                  type="text"
                  required
                  maxLength={80}
                  value={editor.name}
                  onChange={(e) =>
                    setEditor({ ...editor, name: e.target.value })
                  }
                  placeholder="e.g., Catfish Pepper Soup"
                  className="w-full h-10 px-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="item-cat-select"
                    className="block text-xs text-[#A89F91] mb-1.5"
                  >
                    Category
                  </label>
                  <select
                    id="item-cat-select"
                    value={editor.category}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        category: e.target.value as MenuCategoryId,
                      })
                    }
                    className="w-full h-10 px-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] focus:outline-none focus:border-[#D4AF37]"
                  >
                    {MENU_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="item-sort-input"
                    className="block text-xs text-[#A89F91] mb-1.5"
                  >
                    Display Order
                  </label>
                  <input
                    id="item-sort-input"
                    type="number"
                    min={0}
                    max={10000}
                    value={editor.sortOrder}
                    onChange={(e) =>
                      setEditor({ ...editor, sortOrder: e.target.value })
                    }
                    className="w-full h-10 px-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="item-reg-price"
                    className="block text-xs text-[#A89F91] mb-1.5"
                  >
                    Regular Price (₦)
                  </label>
                  <input
                    id="item-reg-price"
                    type="number"
                    required
                    min={0}
                    max={50000000}
                    step={50}
                    value={editor.regularPrice}
                    onChange={(e) =>
                      setEditor({ ...editor, regularPrice: e.target.value })
                    }
                    className="w-full h-10 px-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-vip-price"
                    className="block text-xs text-[#A89F91] mb-1.5"
                  >
                    VIP Price (₦)
                  </label>
                  <input
                    id="item-vip-price"
                    type="number"
                    required
                    min={0}
                    max={50000000}
                    step={50}
                    value={editor.vipPrice}
                    onChange={(e) =>
                      setEditor({ ...editor, vipPrice: e.target.value })
                    }
                    className="w-full h-10 px-3 bg-[#141210] border border-[#D4AF37]/20 text-sm text-[#F7F3EA] tabular-nums focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-5 pt-1 text-xs sm:text-sm text-[#F7F3EA]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.available}
                    onChange={(e) =>
                      setEditor({ ...editor, available: e.target.checked })
                    }
                    className="accent-[#D4AF37] w-4 h-4"
                  />
                  <span>In Stock</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.featured}
                    onChange={(e) =>
                      setEditor({ ...editor, featured: e.target.checked })
                    }
                    className="accent-[#D4AF37] w-4 h-4"
                  />
                  <span>House Favorite</span>
                </label>

                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editor.isStartingPrice}
                    onChange={(e) =>
                      setEditor({
                        ...editor,
                        isStartingPrice: e.target.checked,
                      })
                    }
                    className="accent-[#D4AF37] w-4 h-4"
                  />
                  <span>Starting Price (+)</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-[#D4AF37]/15 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setEditor(null)}
                className="px-4 py-2 text-sm text-[#A89F91] hover:text-[#F7F3EA] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingItem}
                className="px-5 py-2 bg-[#D4AF37] text-[#0A0908] text-sm font-semibold hover:bg-[#E5C158] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {savingItem ? 'Saving...' : 'Save Item'}
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
}
