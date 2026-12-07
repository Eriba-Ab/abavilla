import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  DEFAULT_VENUE_SETTINGS,
  MenuCategoryId,
  MenuItem,
  VALID_CATEGORIES,
  VenueSettings,
  slugifyItemId,
} from '../types/menu';
import { DEFAULT_MENU_ITEMS } from '../data/defaultCatalog';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

export const PRIMARY_OWNER_EMAIL = 'eribab213@gmail.com';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Startup connectivity check per Firebase SDK guidance.
 */
async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (
      error instanceof Error &&
      error.message.includes('the client is offline')
    ) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

// --- Auth Helpers ---
export async function signInStaffWithGoogle(): Promise<User> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  const result = await signInWithPopup(auth, provider);
  return result.user;
}

export async function signOutStaff(): Promise<void> {
  await signOut(auth);
}

export async function verifyUserIsAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if (user.email === PRIMARY_OWNER_EMAIL) return true;
  const adminPath = `admins/${user.uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', user.uid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }
}

// --- Defensive Payload Sanitization (synced with firebase-blueprint.json) ---
function sanitizeString(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}

function sanitizePrice(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.min(Math.round(value), 50000000);
}

function sanitizeCategory(category: MenuCategoryId): MenuCategoryId {
  return VALID_CATEGORIES.includes(category) ? category : 'food';
}

function sanitizeSortOrder(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 1;
  return Math.min(Math.round(value), 10000);
}

function sanitizeDocId(rawId: string): string {
  const cleaned = rawId.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `item-${Date.now()}`;
}

// --- Live Public Menu Subscriptions ---
export function subscribeToPublicMenu(
  onData: (items: MenuItem[], fromCloud: boolean) => void,
  onError: (err: Error) => void,
): () => void {
  const collectionPath = 'menuItems';
  const menuQuery = query(
    collection(db, collectionPath),
    where('isPublic', '==', true),
    limit(200),
  );

  return onSnapshot(
    menuQuery,
    (snapshot) => {
      if (snapshot.empty) {
        onData(DEFAULT_MENU_ITEMS, false);
        return;
      }

      const cloudItems: MenuItem[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          name: typeof data.name === 'string' ? data.name : d.id,
          category: sanitizeCategory(data.category as MenuCategoryId),
          regularPrice: typeof data.regularPrice === 'number' ? data.regularPrice : 0,
          vipPrice: typeof data.vipPrice === 'number' ? data.vipPrice : 0,
          isStartingPrice: Boolean(data.isStartingPrice),
          available: data.available !== false,
          featured: Boolean(data.featured),
          sortOrder: typeof data.sortOrder === 'number' ? data.sortOrder : 999,
          isPublic: data.isPublic !== false,
        };
      });

      cloudItems.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
      onData(cloudItems, true);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, collectionPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export function subscribeToVenueSettings(
  onData: (settings: VenueSettings) => void,
  onError: (err: Error) => void,
): () => void {
  const docPath = 'venueSettings/general';
  return onSnapshot(
    doc(db, 'venueSettings', 'general'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(DEFAULT_VENUE_SETTINGS);
        return;
      }
      const data = snapshot.data();
      onData({
        resortName:
          typeof data.resortName === 'string' && data.resortName.trim()
            ? data.resortName
            : DEFAULT_VENUE_SETTINGS.resortName,
        tagline:
          typeof data.tagline === 'string' && data.tagline.trim()
            ? data.tagline
            : DEFAULT_VENUE_SETTINGS.tagline,
        announcement:
          typeof data.announcement === 'string' ? data.announcement : '',
        serviceHours:
          typeof data.serviceHours === 'string' && data.serviceHours.trim()
            ? data.serviceHours
            : DEFAULT_VENUE_SETTINGS.serviceHours,
        isPublic: true,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, docPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

// --- Admin Mutations ---
export interface MenuItemInput {
  name: string;
  category: MenuCategoryId;
  regularPrice: number;
  vipPrice: number;
  isStartingPrice: boolean;
  available: boolean;
  featured: boolean;
  sortOrder: number;
}

export async function createMenuItem(input: MenuItemInput): Promise<string> {
  const safeName = sanitizeString(input.name, 80);
  if (!safeName) throw new Error('Item name is required.');
  const safeCategory = sanitizeCategory(input.category);
  const itemId = sanitizeDocId(
    `${slugifyItemId(safeCategory, safeName)}-${Date.now().toString(36).slice(-4)}`,
  );
  const docPath = `menuItems/${itemId}`;
  try {
    await setDoc(doc(db, 'menuItems', itemId), {
      name: safeName,
      category: safeCategory,
      regularPrice: sanitizePrice(input.regularPrice),
      vipPrice: sanitizePrice(input.vipPrice),
      isStartingPrice: Boolean(input.isStartingPrice),
      available: Boolean(input.available),
      featured: Boolean(input.featured),
      sortOrder: sanitizeSortOrder(input.sortOrder),
      isPublic: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return itemId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateMenuItem(
  itemId: string,
  input: MenuItemInput,
): Promise<void> {
  const safeId = sanitizeDocId(itemId);
  const safeName = sanitizeString(input.name, 80);
  if (!safeName) throw new Error('Item name is required.');
  const docPath = `menuItems/${safeId}`;
  try {
    await updateDoc(doc(db, 'menuItems', safeId), {
      name: safeName,
      category: sanitizeCategory(input.category),
      regularPrice: sanitizePrice(input.regularPrice),
      vipPrice: sanitizePrice(input.vipPrice),
      isStartingPrice: Boolean(input.isStartingPrice),
      available: Boolean(input.available),
      featured: Boolean(input.featured),
      sortOrder: sanitizeSortOrder(input.sortOrder),
      isPublic: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleMenuItemAvailability(
  itemId: string,
  available: boolean,
): Promise<void> {
  const safeId = sanitizeDocId(itemId);
  const docPath = `menuItems/${safeId}`;
  try {
    await updateDoc(doc(db, 'menuItems', safeId), {
      available: Boolean(available),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteMenuItem(itemId: string): Promise<void> {
  const safeId = sanitizeDocId(itemId);
  const docPath = `menuItems/${safeId}`;
  try {
    await deleteDoc(doc(db, 'menuItems', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function saveVenueSettings(
  settings: Omit<VenueSettings, 'isPublic'>,
): Promise<void> {
  const docPath = 'venueSettings/general';
  const payload = {
    resortName: sanitizeString(settings.resortName, 80) || 'ABA VILLA',
    tagline:
      sanitizeString(settings.tagline, 140) ||
      DEFAULT_VENUE_SETTINGS.tagline,
    announcement: sanitizeString(settings.announcement, 200),
    serviceHours:
      sanitizeString(settings.serviceHours, 100) ||
      DEFAULT_VENUE_SETTINGS.serviceHours,
    isPublic: true,
    updatedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'venueSettings', 'general'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

/**
 * Explicit admin-triggered seeding of the 128-item ABA Villa PDF catalog into Firestore.
 */
export async function seedDefaultCatalog(
  onProgress?: (written: number, total: number) => void,
): Promise<void> {
  const total = DEFAULT_MENU_ITEMS.length;
  const chunkSize = 40;
  let written = 0;

  for (let i = 0; i < total; i += chunkSize) {
    const slice = DEFAULT_MENU_ITEMS.slice(i, i + chunkSize);
    const batch = writeBatch(db);
    for (const item of slice) {
      const safeId = sanitizeDocId(item.id);
      batch.set(doc(db, 'menuItems', safeId), {
        name: sanitizeString(item.name, 80),
        category: sanitizeCategory(item.category),
        regularPrice: sanitizePrice(item.regularPrice),
        vipPrice: sanitizePrice(item.vipPrice),
        isStartingPrice: Boolean(item.isStartingPrice),
        available: true,
        featured: Boolean(item.featured),
        sortOrder: sanitizeSortOrder(item.sortOrder),
        isPublic: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    try {
      await batch.commit();
      written += slice.length;
      onProgress?.(written, total);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'menuItems');
    }
  }

  await saveVenueSettings({
    resortName: DEFAULT_VENUE_SETTINGS.resortName,
    tagline: DEFAULT_VENUE_SETTINGS.tagline,
    announcement: DEFAULT_VENUE_SETTINGS.announcement,
    serviceHours: DEFAULT_VENUE_SETTINGS.serviceHours,
  });
}
