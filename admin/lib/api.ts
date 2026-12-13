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

export function getDivisionForDistrict(district?: string | null): string {
  if (!district) return 'Dhaka';
  const normalized = district.trim().toLowerCase();
  for (const [division, districts] of Object.entries(BD_DIVISIONS)) {
    if (districts.some((d) => d.toLowerCase() === normalized)) return division;
  }
  return 'Dhaka';
}

export const BD_DISTRICTS = Object.values(BD_DIVISIONS).flat().sort();

export function resolveAssetUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl) return '';
  if (pathOrUrl.startsWith('http://') || pathOrUrl.startsWith('https://')) return pathOrUrl;
  return `${SERVER_ORIGIN}${pathOrUrl.startsWith('/') ? '' : '/'}${pathOrUrl}`;
}

export function formatBdt(price?: number | null, priceType = 'fixed'): string {
  if (priceType === 'on_request' || price === null || price === undefined) return 'Price on request';
  const num = new Intl.NumberFormat('en-BD', { maximumFractionDigits: 0 }).format(price);
  return priceType === 'starting' ? `From ৳${num}` : `৳${num}`;
}

export function formatWaMeNumber(raw?: string | null): string {
  const digits = String(raw || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) return `88${digits}`;
  return digits;
}

export function formatCompactCount(count: number): string {
  if (!Number.isFinite(count) || count <= 0) return '';
  if (count < 1000) return String(Math.floor(count));
  if (count < 1_000_000) {
    const k = Math.floor(count / 1000);
    return count % 1000 === 0 ? `${k}k` : `${k}k+`;
  }
  const m = Math.floor(count / 1_000_000);
  return count % 1_000_000 === 0 ? `${m}M` : `${m}M+`;
}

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

export async function portalFetch<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<ApiEnvelope<T>> {
  const url = `${API_BASE_URL}${endpoint.startsWith('/') ? '' : '/'}${endpoint}`;
  const res = await fetch(url, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
  });

  const isAuthEndpointSkipped =
    endpoint.includes('/auth/refresh') ||
    endpoint.includes('/auth/logout') ||
    endpoint.includes('/login');

  if (res.status === 401 && !isAuthEndpointSkipped) {
    const refresh = await fetch(`${API_BASE_URL}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    if (refresh.ok) {
      const retry = await fetch(url, {
        ...options,
        credentials: 'include',
        headers: {
          ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
          ...(options.headers || {}),
        },
      });
      const retryJson = await retry.json().catch(() => ({ success: false, message: 'Request failed' }));
      if (!retry.ok || retryJson.success === false) {
        throw new Error(retryJson.message || `Request failed (${retry.status})`);
      }
      return retryJson as ApiEnvelope<T>;
    }
  }

  const json = await res.json().catch(() => ({
    success: false,
    message: 'Unexpected response from API server',
  }));

  if (!res.ok || json.success === false) {
    throw new Error(json.message || `Request failed (${res.status})`);
  }

  return json as ApiEnvelope<T>;
}
