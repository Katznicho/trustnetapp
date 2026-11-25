import { create } from 'zustand';

import api from '@/services/api';

type ProfileData = Record<string, any>;

type ProfileState = {
  profile: ProfileData | null;
  isLoading: boolean;
  error: string | null;
  loadedFor: string | null;
  fetchProfile: (userID: string, options?: { force?: boolean }) => Promise<void>;
  reset: () => void;
};

/**
 * Agent profile (GetUserProfileData), shared by the dashboard (location) and settings.
 */
export const useProfileStore = create<ProfileState>((set, get) => ({
  profile: null,
  isLoading: false,
  error: null,
  loadedFor: null,
  fetchProfile: async (userID, options) => {
    if (!userID) return;
    const { loadedFor, profile, isLoading } = get();
    if (!options?.force && loadedFor === userID && profile) return;
    if (isLoading && !options?.force) return;

    set({ isLoading: true, error: null });
    try {
      const response = await api.post('/GetUserProfileData', { userID });

      if (response.data.response === 'error') {
        throw new Error(response.data.message || 'Failed to load profile');
      }

      const raw = typeof response.data.data === 'string' ? JSON.parse(response.data.data) : response.data.data;
      // SOAP service may wrap the profile in an array
      const data = Array.isArray(raw) ? raw[0] ?? null : raw;

      set({ profile: data, loadedFor: userID, isLoading: false });
    } catch (error: any) {
      set({ error: error?.message || 'Failed to load profile', isLoading: false });
    }
  },
  reset: () => set({ profile: null, isLoading: false, error: null, loadedFor: null }),
}));

const normalizeKey = (key: string) => key.toLowerCase().replace(/[^a-z0-9]/g, '');

const LOCATION_KEYS = [
  'locationname',
  'location',
  'agentlocation',
  'locationdescription',
  'branchname',
  'branch',
  'station',
  'office',
  'locationcode',
].map(normalizeKey);

/**
 * Finds a location name in any of the given objects, preferring more specific keys
 * (e.g. `locationName` before `locationCode`).
 */
export function findLocationName(...sources: (Record<string, any> | null | undefined)[]): string | null {
  for (const wanted of LOCATION_KEYS) {
    for (const source of sources) {
      if (!source || typeof source !== 'object') continue;
      for (const [key, value] of Object.entries(source)) {
        if (normalizeKey(key) !== wanted) continue;
        if (value === null || value === undefined || typeof value === 'object') continue;
        const text = String(value).trim();
        if (text) return text;
      }
    }
  }
  return null;
}

const PHOTO_KEY_HINTS = ['photo', 'picture', 'image', 'avatar', 'passport', 'pic', 'selfie'];

const BASE64_SIGNATURES: [prefix: string, mime: string][] = [
  ['/9j/', 'image/jpeg'],
  ['iVBORw0KGgo', 'image/png'],
  ['R0lGODlh', 'image/gif'],
  ['R0lGODdh', 'image/gif'],
  ['UklGR', 'image/webp'],
];

export const isBase64ImageValue = (value: string) =>
  value.startsWith('data:image') || BASE64_SIGNATURES.some(([prefix]) => value.startsWith(prefix));

/**
 * Finds the agent's photo in profile data and returns a URI usable by <Image>.
 * Accepts http(s) URLs, data URIs, and raw base64 (detected by file signature, or by a
 * photo-like key holding a long base64 string).
 */
export function findProfilePhoto(data: Record<string, any> | null | undefined): string | null {
  if (!data || typeof data !== 'object') return null;

  for (const [key, rawValue] of Object.entries(data)) {
    if (typeof rawValue !== 'string') continue;
    const value = rawValue.trim();
    if (!value) continue;

    const norm = normalizeKey(key);
    const isPhotoKey = PHOTO_KEY_HINTS.some((hint) => norm.includes(hint));

    if (value.startsWith('data:image')) return value;

    const signature = BASE64_SIGNATURES.find(([prefix]) => value.startsWith(prefix));
    if (signature) return `data:${signature[1]};base64,${value.replace(/\s/g, '')}`;

    if (isPhotoKey) {
      if (/^https?:\/\//i.test(value)) return value;
      const compact = value.replace(/\s/g, '');
      if (compact.length > 200 && /^[A-Za-z0-9+/=]+$/.test(compact)) {
        return `data:image/jpeg;base64,${compact}`;
      }
    }
  }
  return null;
}
