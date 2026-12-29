/*
 * TEMPORARILY DISABLED — Pathao Courier Merchant API adapter (Aladdin v1).
 * Kept here so re-enabling Pathao later only requires uncommenting and re-exporting
 * from ./courierProvider.ts and OrderDispatchModal.tsx.
 *
import crypto from 'crypto';
import { env } from '../../config/env';
import type { CourierProvider, ShipmentInput, ShipmentResult, ShipmentStatusResult } from './courierProvider';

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
      this.baseUrl && this.clientId && this.clientSecret && this.username && this.password && this.storeId
    );
  }
  // Full adapter preserved in git history prior to temporarily disabling Pathao.
}
*/
export {};
