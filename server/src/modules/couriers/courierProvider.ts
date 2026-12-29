import crypto from 'crypto';
import { env } from '../../config/env';

export interface ShipmentInput {
  idempotencyKey: string;
  invoice?: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  recipientDistrict: string;
  codAmount: number;
  weightKg: number;
  note?: string;
}

/**
 * Strip characters that Steadfast replaces server-side (`{ } ; < > $`)
 * and truncate strictly to documented column lengths so payloads match stored values.
 */
function sanitizeSteadfastText(value: string, maxLen: number): string {
  return value
    .replace(/[{};<>$]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Normalize Bangladeshi mobile numbers to local 11-digit format (e.g. 01712345678).
 */
function normalizeSteadfastPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (digits.startsWith('880') && digits.length === 13) {
    return digits.slice(2);
  }
  return digits.slice(0, 40);
}

/**
 * Strict Steadfast status mapping per API guide:
 * Any `*_approval_pending` status is rider-reported only and MUST NOT settle orders
 * as delivered/cancelled until confirmed (`delivered`, `partial_delivered`, or `cancelled`).
 */
export function mapSteadfastDeliveryStatus(
  rawStatus: string
): ShipmentStatusResult['status'] {
  const raw = String(rawStatus || 'unknown').trim().toLowerCase();
  if (raw === 'delivered' || raw === 'partial_delivered') return 'delivered';
  if (raw === 'cancelled') return 'cancelled';
  if (raw === 'pending' || raw === 'in_review') return 'created';
  return 'in_transit';
}

export interface ShipmentResult {
  consignmentId: string;
  trackingCode: string;
  status: 'created' | 'in_transit' | 'delivered' | 'cancelled';
  rawStatus: string;
}

export interface ShipmentStatusResult {
  status: 'created' | 'in_transit' | 'delivered' | 'cancelled' | 'failed';
  rawStatus: string;
  note?: string;
  notFound?: boolean;
}

export interface ReturnRequestInput {
  consignmentId?: string;
  trackingCode?: string;
  invoice?: string;
  reason?: string;
}

export interface ReturnRequestResult {
  ok: boolean;
  alreadyRemoved?: boolean;
  requestId?: string;
  rawStatus?: string;
  message: string;
}

export interface CourierProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  createShipment(input: ShipmentInput): Promise<ShipmentResult>;
  getShipmentStatus(reference: string): Promise<ShipmentStatusResult>;
  createReturnRequest?(input: ReturnRequestInput): Promise<ReturnRequestResult>;
  cancelShipment?(reference: string): Promise<void>;
  verifyWebhookSignature?(payloadRaw: string, signatureHeader: string | undefined): boolean;
}

export class UnconfiguredCourierProvider implements CourierProvider {
  readonly providerName = 'unconfigured';

  isConfigured(): boolean {
    return false;
  }

  async createShipment(): Promise<ShipmentResult> {
    throw new Error(
      'No courier provider is configured. Set STEADFAST_API_KEY and STEADFAST_API_SECRET in server/.env.'
    );
  }

  async getShipmentStatus(): Promise<ShipmentStatusResult> {
    throw new Error('Courier provider is not configured.');
  }
}

/**
 * Steadfast Courier adapter (Packzy / Steadfast API v1).
 */
export class SteadfastCourierProvider implements CourierProvider {
  readonly providerName = 'steadfast';
  private readonly baseUrl: string;
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly webhookSecret: string;

  constructor() {
    const legacySelected = env.COURIER_PROVIDER.startsWith('steadfast');
    this.baseUrl = (
      (legacySelected && env.COURIER_API_BASE_URL) ||
      env.STEADFAST_API_BASE_URL ||
      'https://portal.packzy.com/api/v1'
    ).replace(/\/$/, '');
    this.apiKey = env.STEADFAST_API_KEY || (legacySelected ? env.COURIER_API_KEY || '' : '');
    this.apiSecret =
      env.STEADFAST_API_SECRET || (legacySelected ? env.COURIER_API_SECRET || '' : '');
    this.webhookSecret = env.COURIER_WEBHOOK_SECRET || '';
  }

  isConfigured(): boolean {
    return Boolean(this.baseUrl && this.apiKey && this.apiSecret);
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new Error(
        'Steadfast Courier is missing credentials. Set STEADFAST_API_KEY and STEADFAST_API_SECRET in server/.env.'
      );
    }
  }

  private formatHttpError(status: number, bodyText: string, json?: any): string {
    if (status === 401) {
      return 'Steadfast API 401 Unauthorized: invalid or revoked Api-Key/Secret-Key. Fix credentials before retrying (10 failures in 5 min lock out for 60 min).';
    }
    if (status === 403) {
      return 'Steadfast API 403 Forbidden: merchant account inactive or KYC incomplete.';
    }
    if (status === 422 && json?.errors && typeof json.errors === 'object') {
      const details = Object.entries(json.errors as Record<string, unknown>)
        .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : String(v)}`)
        .join(' | ');
      return `Steadfast validation error (422): ${details}`;
    }
    if (status === 429) {
      return 'Steadfast API 429 Rate Limited: back off before retrying.';
    }
    if (status >= 500) {
      return `Steadfast API error (${status}): upstream server error. Safe to retry with the same invoice number.`;
    }
    const msg = json?.message || bodyText.slice(0, 200) || 'Upstream error';
    return `Steadfast API error (${status}): ${msg}`;
  }

  private getHeaders(includeJson = false): Record<string, string> {
    return {
      ...(includeJson ? { 'Content-Type': 'application/json' } : {}),
      'Api-Key': this.apiKey,
      'Secret-Key': this.apiSecret,
    };
  }

  async ping(): Promise<{ ok: boolean; status: number; body?: unknown }> {
    const response = await fetch(`${this.baseUrl}/ping`, { signal: AbortSignal.timeout(8000) });
    const body = await response.json().catch(() => null);
    return { ok: response.ok, status: response.status, body };
  }

  async getBalance(): Promise<{ currentBalance: number; raw: unknown }> {
    this.assertConfigured();
    const response = await fetch(`${this.baseUrl}/get_balance`, {
      headers: this.getHeaders(false),
      signal: AbortSignal.timeout(10000),
    });
    const text = await response.text().catch(() => '');
    const data = (() => { try { return JSON.parse(text); } catch { return null; } })();
    if (!response.ok || (data?.status && Number(data.status) >= 400)) {
      throw new Error(this.formatHttpError(Number(data?.status) || response.status, text, data));
    }
    return { currentBalance: Number(data?.current_balance ?? 0), raw: data };
  }

  async createShipment(input: ShipmentInput): Promise<ShipmentResult> {
    this.assertConfigured();
    const trimmedAddr = input.recipientAddress.trim();
    const trimmedDist = input.recipientDistrict.trim();
    const fullAddress =
      trimmedDist && !trimmedAddr.toLowerCase().includes(trimmedDist.toLowerCase())
        ? `${trimmedAddr}, ${trimmedDist}`
        : trimmedAddr;

    const payload = {
      invoice: sanitizeSteadfastText(input.invoice || input.idempotencyKey, 100),
      recipient_name: sanitizeSteadfastText(input.recipientName, 100),
      recipient_phone: normalizeSteadfastPhone(input.recipientPhone),
      recipient_address: sanitizeSteadfastText(fullAddress, 490),
      cod_amount: Math.max(0, Math.round(Number(input.codAmount) || 0)),
      note: sanitizeSteadfastText(input.note || '', 480),
    };

    const response = await fetch(`${this.baseUrl}/create_order`, {
      method: 'POST',
      headers: this.getHeaders(true),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });

    const rawText = await response.text().catch(() => '');
    const data = (() => { try { return JSON.parse(rawText); } catch { return null; } })();
    const bodyStatus = data?.status ? Number(data.status) : response.status;
    if (!response.ok || bodyStatus >= 400) {
      throw new Error(this.formatHttpError(bodyStatus || response.status, rawText, data));
    }

    const consignment = data?.consignment || data;
    if (!consignment?.consignment_id && !consignment?.tracking_code) {
      throw new Error('Unexpected Steadfast API response shape');
    }

    return {
      consignmentId: String(consignment.consignment_id || consignment.tracking_code),
      trackingCode: String(consignment.tracking_code || consignment.consignment_id),
      status: 'created',
      rawStatus: String(consignment.status || 'in_review'),
    };
  }

  async getShipmentStatus(reference: string): Promise<ShipmentStatusResult> {
    this.assertConfigured();
    const response = await fetch(
      `${this.baseUrl}/status_by_trackingcode/${encodeURIComponent(reference)}`,
      { headers: this.getHeaders(false), signal: AbortSignal.timeout(10000) }
    );
    const rawText = await response.text().catch(() => '');
    const data = (() => { try { return JSON.parse(rawText); } catch { return null; } })();
    if (response.status === 404 || Number(data?.status) === 404) {
      return { status: 'cancelled', rawStatus: 'not_found', notFound: true };
    }
    if (!response.ok) {
      throw new Error(this.formatHttpError(response.status, rawText, data));
    }
    const raw = String(data?.delivery_status || 'unknown').toLowerCase();
    return { status: mapSteadfastDeliveryStatus(raw), rawStatus: raw };
  }

  async createReturnRequest(input: ReturnRequestInput): Promise<ReturnRequestResult> {
    this.assertConfigured();
    const payload: Record<string, string | number> = {};
    if (input.consignmentId && /^\d+$/.test(input.consignmentId.trim())) {
      payload.consignment_id = Number(input.consignmentId.trim());
    } else if (input.trackingCode?.trim()) {
      payload.tracking_code = sanitizeSteadfastText(input.trackingCode, 100);
    } else if (input.invoice?.trim()) {
      payload.invoice = sanitizeSteadfastText(input.invoice, 100);
    } else {
      throw new Error('A consignment ID, tracking code, or invoice is required to remove a parcel.');
    }
    if (input.reason?.trim()) payload.reason = sanitizeSteadfastText(input.reason, 480);

    const response = await fetch(`${this.baseUrl}/create_return_request`, {
      method: 'POST',
      headers: this.getHeaders(true),
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(12000),
    });
    const rawText = await response.text().catch(() => '');
    const data = (() => { try { return JSON.parse(rawText); } catch { return null; } })();
    const bodyStatus = data?.status ? Number(data.status) : response.status;
    if (response.status === 404 || bodyStatus === 404) {
      return {
        ok: true,
        alreadyRemoved: true,
        message: 'Parcel was not found on Steadfast (already removed). Order restored to pending.',
      };
    }
    if (!response.ok || bodyStatus >= 400) {
      const lowerMsg = rawText.toLowerCase();
      if (lowerMsg.includes('not found') || lowerMsg.includes('does not exist')) {
        return {
          ok: true,
          alreadyRemoved: true,
          message: 'Parcel was already removed from Steadfast. Order restored to pending.',
        };
      }
      throw new Error(this.formatHttpError(bodyStatus || response.status, rawText, data));
    }
    return {
      ok: true,
      requestId: data?.id ? String(data.id) : undefined,
      rawStatus: data?.status ? String(data.status) : 'pending',
      message: 'Return request submitted to Steadfast. Order has been reverted to pending.',
    };
  }

  async getStatusByInvoice(invoice: string): Promise<ShipmentStatusResult> {
    this.assertConfigured();
    const response = await fetch(
      `${this.baseUrl}/status_by_invoice/${encodeURIComponent(invoice)}`,
      { headers: this.getHeaders(false), signal: AbortSignal.timeout(10000) }
    );
    const rawText = await response.text().catch(() => '');
    const data = (() => { try { return JSON.parse(rawText); } catch { return null; } })();
    if (response.status === 404 || Number(data?.status) === 404) {
      return { status: 'cancelled', rawStatus: 'not_found', notFound: true };
    }
    if (!response.ok) {
      throw new Error(this.formatHttpError(response.status, rawText, data));
    }
    const raw = String(data?.delivery_status || 'unknown').toLowerCase();
    return { status: mapSteadfastDeliveryStatus(raw), rawStatus: raw };
  }

  verifyWebhookSignature(payloadRaw: string, signatureHeader: string | undefined): boolean {
    if (!this.webhookSecret || !signatureHeader) return false;
    const expected = crypto
      .createHmac('sha256', this.webhookSecret)
      .update(payloadRaw)
      .digest('hex');
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
}

// PathaoCourierProvider is temporarily disabled and archived in ./pathao.provider.disabled.ts

export function getCourierProvider(preferred?: 'auto' | 'steadfast'): CourierProvider {
  const steadfast = new SteadfastCourierProvider();
  if (preferred === 'steadfast') return steadfast;
  if (steadfast.isConfigured()) return steadfast;
  return new UnconfiguredCourierProvider();
}

export function getCourierIntegrationsStatus() {
  const steadfast = new SteadfastCourierProvider();
  const active = getCourierProvider('auto');
  return {
    activeProvider: active.providerName,
    configured: active.isConfigured(),
    providers: {
      steadfast: {
        configured: steadfast.isConfigured(),
        baseUrl: env.STEADFAST_API_BASE_URL,
        requiredEnv: ['STEADFAST_API_KEY', 'STEADFAST_API_SECRET'],
      },
    },
  };
}
