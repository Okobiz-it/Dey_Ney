import { CategoryItem } from '@/types/marketplace';

export interface FlatCategory extends CategoryItem {
  attributeSchema?: string[];
}

export const MAX_DEVICE_UPLOADS = 10;
const DEVICE_UPLOAD_WINDOW_MS = 24 * 60 * 60 * 1000;
const DEVICE_UPLOAD_KEY = 'bh_sell_uploads_v1';

export function readRecentDeviceUploads(): number[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(DEVICE_UPLOAD_KEY);
    const parsed = raw ? (JSON.parse(raw) as number[]) : [];
    const cutoff = Date.now() - DEVICE_UPLOAD_WINDOW_MS;
    const active = Array.isArray(parsed)
      ? parsed.filter((ts) => typeof ts === 'number' && ts > cutoff)
      : [];
    window.localStorage.setItem(DEVICE_UPLOAD_KEY, JSON.stringify(active));
    return active;
  } catch {
    return [];
  }
}

export function recordDeviceUpload(): number {
  if (typeof window === 'undefined') return 0;
  try {
    const next = [...readRecentDeviceUploads(), Date.now()];
    window.localStorage.setItem(DEVICE_UPLOAD_KEY, JSON.stringify(next));
    return next.length;
  } catch {
    return 0;
  }
}
