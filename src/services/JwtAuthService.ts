import fs from 'fs/promises';
import path from 'path';
import axios from 'axios';

export interface TokenProvider {
  getToken(): Promise<string>;
}

interface TokenRequest {
  public_key: string;
}

interface TokenResponse {
  success: boolean;
  message: string;
  timestamp: string;
  token?: string;
}

interface ErrorResponse {
  success: boolean;
  error: string;
}

/**
 * JwtAuthService
 *
 * Reads a PEM-encoded public key from disk and exchanges it for a JWT token
 * via the API endpoint: POST /api/v1/auth/token { public_key }.
 * Caches the token for 23 hours to allow buffer before actual expiry.
 */
export class JwtAuthService implements TokenProvider {
  private readonly apiBaseURL: string;
  private readonly publicKeyPath: string;
  private token: string | undefined;
  private tokenExpiresAt: number = 0;

  constructor(params: { apiBaseURL: string; publicKeyPath: string }) {
    this.apiBaseURL = params.apiBaseURL.replace(/\/$/, '');
    this.publicKeyPath = path.resolve(params.publicKeyPath);
  }

  async getToken(): Promise<string> {
    const now = Date.now();
    if (this.token && now < this.tokenExpiresAt) {
      return this.token;
    }
    await this.refreshToken();
    if (!this.token) {
      throw new Error('Failed to obtain JWT token');
    }
    return this.token;
  }

  private async refreshToken(): Promise<void> {
    const publicKeyPEM = await this.loadPublicKey();
    const url = `${this.apiBaseURL}/api/v1/auth/token`;
    try {
      const resp = await axios.post(url, { public_key: publicKeyPEM } as TokenRequest, {
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'User-Agent': 'GthulhuMCP/1.0.0'
        },
        timeout: 30000,
      });

      const data = resp.data as TokenResponse;
      if (!data?.success || !data?.token) {
        throw new Error(`Token request unsuccessful: ${data?.message || 'no token returned'}`);
      }
      this.token = data.token;
      // 23 hours from now (one hour buffer below typical 24h)
      this.tokenExpiresAt = Date.now() + 23 * 60 * 60 * 1000;
    } catch (err: any) {
      // Attempt to parse structured error if provided
      const msg = err?.response?.data?.error || err?.message || String(err);
      throw new Error(`Failed to obtain JWT token: ${msg}`);
    }
  }

  private async loadPublicKey(): Promise<string> {
    try {
      const keyData = await fs.readFile(this.publicKeyPath, 'utf8');
      // basic PEM sanity check
      if (!/-----BEGIN PUBLIC KEY-----[\s\S]*-----END PUBLIC KEY-----/m.test(keyData)) {
        throw new Error('Invalid PEM public key format');
      }
      return keyData;
    } catch (e: any) {
      throw new Error(`Failed to read public key file: ${e?.message || String(e)}`);
    }
  }
}
