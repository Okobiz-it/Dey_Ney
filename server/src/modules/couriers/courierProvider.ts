import crypto from 'crypto';
import { env } from '../../config/env';

export interface ShipmentInput {
  idempotencyKey: string;
  recipientName: string;
  recipientPhone: string;
  recipientAddress: string;
  recipientDistrict: string;
  codAmount: number;
  weightKg: number;
  note?: string;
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
}

export interface CourierProvider {
  readonly providerName: string;
  isConfigured(): boolean;
  createShipment(input: ShipmentInput): Promise<ShipmentResult>;
  getShipmentStatus(reference: string): Promise<ShipmentStatusResult>;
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
      'No courier provider is configured. Set STEADFAST_* or PATHAO_* credentials in server/.env.'
    );
  }

  async getShipmentStatus(): Promise<ShipmentStatusResult> {
    throw new Error('Courier provider is not configured.');
  }
}

/**
 * Steadfast Courier adapter (Packzy / Steadfast API v1).
 * Ready to dispatch live orders as soon as STEADFAST_API_KEY & STEADFAST_API_SECRET are set in server/.env.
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

  async createShipment(input: ShipmentInput): Promise<ShipmentResult> {
    this.assertConfigured();
    const response = await fetch(`${this.baseUrl}/create_order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Api-Key': this.apiKey,
        'Secret-Key': this.apiSecret,
      },
      body: JSON.stringify({
        invoice: input.idempotencyKey,
        recipient_name: input.recipientName,
        recipient_phone: input.recipientPhone,
        recipient_address: `${input.recipientAddress}, ${input.recipientDistrict}`,
        cod_amount: input.codAmount,
        note: input.note || '',
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => 'Upstream error');
      throw new Error(`Steadfast API error (${response.status}): ${errText.slice(0, 200)}`);
    }

    const data = (await response.json()) as any;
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
      {
        headers: {
          'Api-Key': this.apiKey,
          'Secret-Key': this.apiSecret,
        },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!response.ok) {
      throw new Error(`Steadfast status lookup failed (${response.status})`);
    }
    const data = (await response.json()) as any;
    const raw = String(data?.delivery_status || 'unknown').toLowerCase();
    let mapped: ShipmentStatusResult['status'] = 'in_transit';
    if (raw.includes('delivered')) mapped = 'delivered';
    else if (raw.includes('cancel')) mapped = 'cancelled';
    else if (raw.includes('pending') || raw.includes('review')) mapped = 'created';

    return { status: mapped, rawStatus: raw };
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

/**
 * Pathao Courier Merchant API adapter (Aladdin v1).
 * Automatically caches OAuth bearer tokens when PATHAO_* env variables are set.
 */
export class PathaoCourierProvider implements CourierProvider {
  readonly providerName = 'pathao';
  private readonly baseUrl: string;
  private readonly clientId: string;
  private readonly clientSecret: string;
  private readonly username: string;
  private readonly password: string;
  private readonly storeId: string;
  private cachedToken: { token: string; expiresAt: number } | null = null;

  constructor() {
    this.baseUrl = (env.PATHAO_API_BASE_URL || 'https://api-hermes.pathao.com').replace(/\/$/, '');
    this.clientId = env.PATHAO_CLIENT_ID || '';
    this.clientSecret = env.PATHAO_CLIENT_SECRET || '';
    this.username = env.PATHAO_USERNAME || '';
    this.password = env.PATHAO_PASSWORD || '';
    this.storeId = env.PATHAO_STORE_ID || '';
  }

  isConfigured(): boolean {
    return Boolean(
      this.baseUrl &&
        this.clientId &&
        this.clientSecret &&
        this.username &&
        this.password &&
        this.storeId
    );
  }

  private assertConfigured(): void {
    if (!this.isConfigured()) {
      throw new Error(
        'Pathao Courier is missing credentials. Set PATHAO_CLIENT_ID, PATHAO_CLIENT_SECRET, PATHAO_USERNAME, PATHAO_PASSWORD, and PATHAO_STORE_ID in server/.env.'
      );
    }
  }

  private async getAccessToken(): Promise<string> {
    this.assertConfigured();
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 60_000) {
      return this.cachedToken.token;
    }

    const res = await fetch(`${this.baseUrl}/aladdin/api/v1/issue-token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        client_id: this.clientId,
        client_secret: this.clientSecret,
        username: this.username,
        password: this.password,
        grant_type: 'password',
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Token issue failed');
      throw new Error(`Pathao Auth error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const json = (await res.json()) as any;
    const token = json?.access_token;
    if (!token) throw new Error('Pathao token response missing access_token');
    const expiresInSec = Number(json?.expires_in) || 3600;
    this.cachedToken = { token, expiresAt: Date.now() + expiresInSec * 1000 };
    return token;
  }

  async createShipment(input: ShipmentInput): Promise<ShipmentResult> {
    const token = await this.getAccessToken();
    const res = await fetch(`${this.baseUrl}/aladdin/api/v1/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        store_id: Number(this.storeId) || this.storeId,
        merchant_order_id: input.idempotencyKey,
        recipient_name: input.recipientName,
        recipient_phone: input.recipientPhone,
        recipient_address: `${input.recipientAddress}, ${input.recipientDistrict}`,
        delivery_type: 48,
        item_type: 2,
        special_instruction: input.note || '',
        item_quantity: 1,
        item_weight: String(Math.max(0.5, input.weightKg)),
        amount_to_collect: Math.round(input.codAmount),
        item_description: input.note || 'Marketplace parcel',
      }),
      signal: AbortSignal.timeout(12000),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => 'Upstream error');
      throw new Error(`Pathao API error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const json = (await res.json()) as any;
    const consignmentId = json?.data?.consignment_id;
    if (!consignmentId) {
      throw new Error('Unexpected Pathao API response shape');
    }

    return {
      consignmentId: String(consignmentId),
      trackingCode: String(consignmentId),
      status: 'created',
      rawStatus: String(json?.data?.order_status || 'Pending'),
    };
  }

  async getShipmentStatus(reference: string): Promise<ShipmentStatusResult> {
    const token = await this.getAccessToken();
    const res = await fetch(
      `${this.baseUrl}/aladdin/api/v1/orders/${encodeURIComponent(reference)}/info`,
      {
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!res.ok) {
      throw new Error(`Pathao status lookup failed (${res.status})`);
    }
    const json = (await res.json()) as any;
    const raw = String(json?.data?.order_status || 'unknown').toLowerCase();
    let mapped: ShipmentStatusResult['status'] = 'in_transit';
    if (raw.includes('delivered')) mapped = 'delivered';
    else if (raw.includes('cancel') || raw.includes('return')) mapped = 'cancelled';
    else if (raw.includes('pending') || raw.includes('pickup')) mapped = 'created';

    return { status: mapped, rawStatus: raw };
  }

  verifyWebhookSignature(payloadRaw: string, signatureHeader: string | undefined): boolean {
    const secret = env.COURIER_WEBHOOK_SECRET || '';
    if (!secret || !signatureHeader) return false;
    const expected = crypto
      .createHmac('sha256', secret)
      .update(payloadRaw)
      .digest('hex');
    const a = Buffer.from(signatureHeader);
    const b = Buffer.from(expected);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
}

export function getCourierProvider(preferred?: 'auto' | 'steadfast' | 'pathao'): CourierProvider {
  const steadfast = new SteadfastCourierProvider();
  const pathao = new PathaoCourierProvider();

  if (preferred === 'steadfast') return steadfast;
  if (preferred === 'pathao') return pathao;

  if (env.COURIER_PROVIDER.startsWith('pathao') && pathao.isConfigured()) return pathao;
  if (env.COURIER_PROVIDER.startsWith('steadfast') && steadfast.isConfigured()) return steadfast;

  if (steadfast.isConfigured()) return steadfast;
  if (pathao.isConfigured()) return pathao;

  return new UnconfiguredCourierProvider();
}

export function getCourierIntegrationsStatus() {
  const steadfast = new SteadfastCourierProvider();
  const pathao = new PathaoCourierProvider();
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
      pathao: {
        configured: pathao.isConfigured(),
        baseUrl: env.PATHAO_API_BASE_URL,
        requiredEnv: [
          'PATHAO_CLIENT_ID',
          'PATHAO_CLIENT_SECRET',
          'PATHAO_USERNAME',
          'PATHAO_PASSWORD',
          'PATHAO_STORE_ID',
        ],
      },
    },
  };
}
