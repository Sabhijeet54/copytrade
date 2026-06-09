import crypto from 'crypto';
import { BrokerType } from '@prisma/client';

type OAuthStatePayload = {
  userId: string;
  brokerAccountId: string;
  brokerType: BrokerType;
  ts: number;
  flow?: 'CLIENT_CONNECT' | 'MASTER_CONNECT';
};

export type BrokerTokenResult = {
  accessToken: string;
  refreshToken?: string | null;
  expiresInSeconds?: number;
};

export type BrokerClientCredentials = {
  apiKey: string;
  apiSecret?: string | null;
};

function getRedirectUri(brokerType?: BrokerType): string {
  const appUrl = process.env.APP_URL || process.env.NEXTAUTH_URL || 'http://localhost:3000';
  const broker = (brokerType || BrokerType.ZERODHA).toLowerCase();
  return `${appUrl}/api/brokers/callback/${broker}`;
}

function getStateSecret(): string {
  return process.env.OAUTH_STATE_SECRET || process.env.NEXTAUTH_SECRET || 'dev-secret-change-in-production';
}

function signState(payload: OAuthStatePayload): string {
  return crypto
    .createHmac('sha256', getStateSecret())
    .update(JSON.stringify(payload))
    .digest('base64url');
}

export function encodeOAuthState(payload: OAuthStatePayload): string {
  return Buffer.from(JSON.stringify({ payload, sig: signState(payload) })).toString('base64url');
}

export function decodeOAuthState(state: string): OAuthStatePayload {
  const decoded = Buffer.from(state, 'base64url').toString('utf8');
  const parsed = JSON.parse(decoded) as { payload: OAuthStatePayload; sig: string };
  const expected = signState(parsed.payload);
  const received = Buffer.from(parsed.sig);
  const signed = Buffer.from(expected);

  if (received.length !== signed.length || !crypto.timingSafeEqual(received, signed)) {
    throw new Error('Invalid OAuth state signature');
  }

  return parsed.payload;
}

export function isStateFresh(ts: number): boolean {
  return Date.now() - ts <= 15 * 60 * 1000;
}

export function buildAuthorizationUrl(
  brokerType: BrokerType,
  state: string,
  credentials: BrokerClientCredentials
): string {
  const redirectUri = encodeURIComponent(getRedirectUri(brokerType));
  const cfg = credentials;

  if (!cfg.apiKey) {
    throw new Error(`${brokerType} API key is not configured`);
  }

  switch (brokerType) {
    case BrokerType.ZERODHA:
      return `https://kite.zerodha.com/connect/login?v=3&api_key=${encodeURIComponent(cfg.apiKey)}&redirect_uri=${redirectUri}&state=${encodeURIComponent(state)}`;

    case BrokerType.UPSTOX:
      return `https://api.upstox.com/v2/login/authorization/dialog?response_type=code&client_id=${encodeURIComponent(cfg.apiKey)}&redirect_uri=${redirectUri}&state=${encodeURIComponent(state)}`;

    case BrokerType.FYERS: {
      const authUrl = process.env.FYERS_AUTH_URL;
      if (!authUrl) throw new Error('FYERS_AUTH_URL is not configured');
      return `${authUrl}?response_type=code&client_id=${encodeURIComponent(cfg.apiKey)}&redirect_uri=${redirectUri}&state=${encodeURIComponent(state)}`;
    }

    case BrokerType.ANGEL_ONE: {
      const authUrl = process.env.ANGEL_ONE_AUTH_URL;
      if (!authUrl) throw new Error('ANGEL_ONE_AUTH_URL is not configured');
      return `${authUrl}?response_type=code&client_id=${encodeURIComponent(cfg.apiKey)}&redirect_uri=${redirectUri}&state=${encodeURIComponent(state)}`;
    }

    case BrokerType.DHAN: {
      const authUrl = process.env.DHAN_AUTH_URL;
      if (!authUrl) throw new Error('DHAN_AUTH_URL is not configured');
      return `${authUrl}?response_type=code&client_id=${encodeURIComponent(cfg.apiKey)}&redirect_uri=${redirectUri}&state=${encodeURIComponent(state)}`;
    }

    default:
      throw new Error(`Unsupported broker auth flow: ${brokerType}`);
  }
}

export function getBrokerAppCredentials(brokerType: BrokerType): BrokerClientCredentials {
  const normalized = brokerType.toString();
  const apiKey =
    process.env[`${normalized}_API_KEY`] ||
    process.env[`${normalized}_CLIENT_ID`] ||
    process.env.BROKER_APP_API_KEY;
  const apiSecret =
    process.env[`${normalized}_API_SECRET`] ||
    process.env[`${normalized}_CLIENT_SECRET`] ||
    process.env.BROKER_APP_API_SECRET ||
    null;

  if (!apiKey) {
    throw new Error('Broker configuration missing. Please save Master credentials first.');
  }

  return { apiKey, apiSecret };
}

export function buildClientAuthorizationUrl(
  brokerType: BrokerType,
  state: string
): string {
  return buildAuthorizationUrl(brokerType, state, getBrokerAppCredentials(brokerType));
}

export async function exchangeBrokerToken(
  brokerType: BrokerType,
  params: URLSearchParams,
  credentials: BrokerClientCredentials
): Promise<BrokerTokenResult> {
  const cfg = credentials;
  const redirectUri = getRedirectUri(brokerType);

  switch (brokerType) {
    case BrokerType.ZERODHA: {
      const requestToken = params.get('request_token');
      if (!requestToken) throw new Error('Missing request_token from Zerodha callback');
      if (!cfg.apiSecret) throw new Error('API secret is required for Zerodha token exchange');

      const checksum = crypto
        .createHash('sha256')
        .update(`${cfg.apiKey}${requestToken}${cfg.apiSecret}`)
        .digest('hex');

      const body = new URLSearchParams({
        api_key: cfg.apiKey,
        request_token: requestToken,
        checksum,
      });

      const response = await fetch('https://api.kite.trade/session/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body,
      });

      if (!response.ok) throw new Error('Zerodha token exchange failed');
      const data = await response.json();
      return {
        accessToken: data?.data?.access_token,
        refreshToken: data?.data?.refresh_token || null,
        expiresInSeconds: 24 * 60 * 60,
      };
    }

    case BrokerType.UPSTOX: {
      const code = params.get('code');
      if (!code) throw new Error('Missing code from Upstox callback');
      if (!cfg.apiSecret) throw new Error('API secret is required for Upstox token exchange');

      const body = new URLSearchParams({
        code,
        client_id: cfg.apiKey,
        client_secret: cfg.apiSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      });

      const response = await fetch('https://api.upstox.com/v2/login/authorization/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded',
          Accept: 'application/json',
        },
        body,
      });

      if (!response.ok) throw new Error('Upstox token exchange failed');
      const data = await response.json();
      return {
        accessToken: data?.access_token,
        refreshToken: data?.refresh_token || null,
        expiresInSeconds: data?.expires_in || 24 * 60 * 60,
      };
    }

    case BrokerType.FYERS: {
      const tokenUrl = process.env.FYERS_TOKEN_URL;
      const code = params.get('code');
      if (!tokenUrl) throw new Error('FYERS_TOKEN_URL is not configured');
      if (!code) throw new Error('Missing code from Fyers callback');

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grant_type: 'authorization_code',
          appIdHash: cfg.apiSecret || '',
          code,
          redirect_uri: redirectUri,
          client_id: cfg.apiKey,
        }),
      });

      if (!response.ok) throw new Error('Fyers token exchange failed');
      const data = await response.json();
      return {
        accessToken: data?.access_token,
        refreshToken: data?.refresh_token || null,
        expiresInSeconds: data?.expires_in || 24 * 60 * 60,
      };
    }

    case BrokerType.ANGEL_ONE: {
      const tokenUrl = process.env.ANGEL_ONE_TOKEN_URL;
      const code = params.get('code');
      if (!tokenUrl) throw new Error('ANGEL_ONE_TOKEN_URL is not configured');
      if (!code) throw new Error('Missing code from Angel callback');
      if (!cfg.apiSecret) throw new Error('API secret is required for Angel token exchange');

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: cfg.apiKey,
          client_secret: cfg.apiSecret,
          redirect_uri: redirectUri,
        }),
      });

      if (!response.ok) throw new Error('Angel token exchange failed');
      const data = await response.json();
      return {
        accessToken: data?.access_token,
        refreshToken: data?.refresh_token || null,
        expiresInSeconds: data?.expires_in || 24 * 60 * 60,
      };
    }

    case BrokerType.DHAN: {
      const tokenUrl = process.env.DHAN_TOKEN_URL;
      const code = params.get('code');
      if (!tokenUrl) throw new Error('DHAN_TOKEN_URL is not configured');
      if (!code) throw new Error('Missing code from Dhan callback');
      if (!cfg.apiSecret) throw new Error('API secret is required for Dhan token exchange');

      const response = await fetch(tokenUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          client_id: cfg.apiKey,
          client_secret: cfg.apiSecret,
          redirect_uri: redirectUri,
        }),
      });

      if (!response.ok) throw new Error('Dhan token exchange failed');
      const data = await response.json();
      return {
        accessToken: data?.access_token,
        refreshToken: data?.refresh_token || null,
        expiresInSeconds: data?.expires_in || 24 * 60 * 60,
      };
    }

    default:
      throw new Error(`Unsupported broker token exchange: ${brokerType}`);
  }
}
