export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1'
)
  .trim()
  .replace(/\/+$/, '');

export const SERVER_ORIGIN = API_BASE_URL.replace(/\/api\/v1\/?$/, '');

export const SOCKET_BASE_URL = (
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  (process.env.NEXT_PUBLIC_API_URL ? SERVER_ORIGIN : 'http://localhost:5000')
)
  .trim()
  .replace(/\/+$/, '');

export function resolveAssetUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return '/images/product-placeholder.svg';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://') || pathOrUrl.startsWith('/images/')) {
    return pathOrUrl;
  }
  return `${SERVER_ORIGIN}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function formatBdtPrice(
  price?: number | null,
  _priceType: 'fixed' | 'starting' | 'on_request' = 'fixed',
  lang: 'bn' | 'en' = 'en'
): string {
  if (price === null || price === undefined) {
    return lang === 'bn' ? 'আলোচনা সাপেক্ষে' : 'Price on request';
  }
  const formatted = new Intl.NumberFormat(lang === 'bn' ? 'bn-BD' : 'en-BD', {
    maximumFractionDigits: 0,
  }).format(price);
  return `৳${formatted}`;
}

export function getDiscountedPrice(
  price?: number | null,
  discountType?: 'percent' | 'fixed',
  discountValue?: number | null,
  discountPercent?: number | null,
  lang: 'bn' | 'en' = 'en'
): { hasDiscount: boolean; finalPrice: number | null; originalPrice: number | null; badgeLabel: string } {
  if (price === null || price === undefined || price <= 0) {
    return { hasDiscount: false, finalPrice: price ?? null, originalPrice: null, badgeLabel: '' };
  }
  const locale = lang === 'bn' ? 'bn-BD' : 'en-BD';
  if (discountType === 'fixed' && Number(discountValue) > 0) {
    const off = Number(discountValue);
    const finalPrice = Math.max(0, Math.round(price - off));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-৳${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(off)}`,
    };
  }
  const pct = Number(discountPercent) > 0 ? Number(discountPercent) : discountType !== 'fixed' && Number(discountValue) > 0 ? Number(discountValue) : 0;
  if (pct > 0) {
    const finalPrice = Math.max(0, Math.round(price - (price * pct) / 100));
    return {
      hasDiscount: finalPrice < price,
      finalPrice,
      originalPrice: price,
      badgeLabel: `-${new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(pct)}%`,
    };
  }
  return { hasDiscount: false, finalPrice: price, originalPrice: null, badgeLabel: '' };
}

export const BD_DIVISIONS: Record<string, string[]> = {
  Dhaka: [
    'Dhaka', 'Faridpur', 'Gazipur', 'Gopalganj', 'Kishoreganj', 'Madaripur',
    'Manikganj', 'Munshiganj', 'Narayanganj', 'Narsingdi', 'Rajbari', 'Shariatpur', 'Tangail',
  ],
  Chattogram: [
    'Bandarban', 'Brahmanbaria', 'Chandpur', 'Chattogram', "Cox's Bazar", 'Cumilla',
    'Feni', 'Khagrachhari', 'Lakshmipur', 'Noakhali', 'Rangamati',
  ],
  Rajshahi: [
    'Bogura', 'Chapainawabganj', 'Joypurhat', 'Naogaon', 'Natore', 'Pabna', 'Rajshahi', 'Sirajganj',
  ],
  Khulna: [
    'Bagerhat', 'Chuadanga', 'Jashore', 'Jhenaidah', 'Khulna', 'Kushtia', 'Magura', 'Meherpur', 'Narail', 'Satkhira',
  ],
  Barishal: ['Barguna', 'Barishal', 'Bhola', 'Jhalokathi', 'Patuakhali', 'Pirojpur'],
  Sylhet: ['Habiganj', 'Moulvibazar', 'Sunamganj', 'Sylhet'],
  Rangpur: ['Dinajpur', 'Gaibandha', 'Kurigram', 'Lalmonirhat', 'Nilphamari', 'Panchagarh', 'Rangpur', 'Thakurgaon'],
  Mymensingh: ['Jamalpur', 'Mymensingh', 'Netrokona', 'Sherpur'],
};

export const BD_DIVISION_NAMES = Object.keys(BD_DIVISIONS);

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
  meta?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

const VISITOR_TOKEN_STORAGE_KEY = 'bh_vid_token';
const DEVICE_ID_STORAGE_KEY = 'bh_device_id';

export function getDeviceId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let id = window.localStorage.getItem(DEVICE_ID_STORAGE_KEY);
    if (!id) {
      id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(DEVICE_ID_STORAGE_KEY, id);
    }
    return id;
  } catch {
    return null;
  }
}

export function getStoredVisitorToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(VISITOR_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function storeVisitorToken(token: string | null | undefined, force = false): void {
  if (typeof window === 'undefined' || !token) return;
  try {
    // Lock in the first server-signed visitor token during parallel first-load requests,
    // while allowing recovery if a previously sent token was rotated/rejected by the server.
    if (force || !window.localStorage.getItem(VISITOR_TOKEN_STORAGE_KEY)) {
      window.localStorage.setItem(VISITOR_TOKEN_STORAGE_KEY, token);
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export async function apiFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiEnvelope<T>> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const visitorToken = getStoredVisitorToken();
  const deviceId = getDeviceId();
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(visitorToken ? { 'X-Visitor-Token': visitorToken } : {}),
      ...(deviceId ? { 'X-Device-Id': deviceId } : {}),
      ...(options.headers || {}),
    },
  });

  const serverVisitorToken = res.headers.get('x-visitor-token');
  if (serverVisitorToken) {
    storeVisitorToken(serverVisitorToken, Boolean(visitorToken));
  }

  const json = await res.json().catch(() => ({
    success: false,
    message: 'Unexpected response from server',
  }));

  if (!res.ok || json.success === false) {
    let detailMessage = '';
    if (json.details && typeof json.details === 'object') {
      const messages = Object.values(json.details as Record<string, unknown>)
        .flatMap((v) => (Array.isArray(v) ? v : [v]))
        .filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
      if (messages.length > 0) {
        detailMessage = messages.join(' ');
      }
    }
    throw new Error(detailMessage || json.message || `Request failed (${res.status})`);
  }

  return json as ApiEnvelope<T>;
}
