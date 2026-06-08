// services/brokers/broker-session-manager.ts
import { prisma } from '@/lib/db/prisma';
import { encryptData, decryptData } from '@/lib/utils/encryption';
import { BrokerType } from '@prisma/client';
import { BrokerFactory } from './factory';
import { BrokerCredentials } from './types';

export class BrokerSessionManager {
  /**
   * Create or update broker session with encrypted tokens
   */
  static async saveSession(
    brokerAccountId: string,
    brokerType: BrokerType,
    accessToken: string,
    refreshToken: string | null,
    expiresInSeconds: number = 86400 // 24 hours default
  ): Promise<void> {
    try {
      const tokenExpiresAt = new Date(Date.now() + expiresInSeconds * 1000);

      const encryptedAccessToken = encryptData(accessToken);
      const encryptedRefreshToken = refreshToken ? encryptData(refreshToken) : null;

      await prisma.brokerSession.upsert({
        where: { brokerAccountId },
        create: {
          brokerAccountId,
          brokerType,
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken,
          tokenExpiresAt,
          status: 'ACTIVE',
        },
        update: {
          accessToken: encryptedAccessToken,
          refreshToken: encryptedRefreshToken,
          tokenExpiresAt,
          lastRefreshedAt: new Date(),
          status: 'ACTIVE',
        },
      });
    } catch (error) {
      console.error('Error saving broker session:', error);
      throw error;
    }
  }

  /**
   * Retrieve decrypted broker session
   */
  static async getSession(brokerAccountId: string): Promise<{
    accessToken: string;
    refreshToken: string | null;
    isExpired: boolean;
  } | null> {
    try {
      const session = await prisma.brokerSession.findUnique({
        where: { brokerAccountId },
      });

      if (!session) return null;

      const isExpired = new Date() >= session.tokenExpiresAt;

      return {
        accessToken: decryptData(session.accessToken),
        refreshToken: session.refreshToken ? decryptData(session.refreshToken) : null,
        isExpired,
      };
    } catch (error) {
      console.error('Error retrieving broker session:', error);
      throw error;
    }
  }

  /**
   * Revoke broker session
   */
  static async revokeSession(brokerAccountId: string): Promise<void> {
    try {
      await prisma.brokerSession.update({
        where: { brokerAccountId },
        data: {
          status: 'REVOKED',
          accessToken: '',
          refreshToken: null,
        },
      });
    } catch (error) {
      console.error('Error revoking broker session:', error);
      throw error;
    }
  }

  /**
   * Get broker account with decrypted credentials
   */
  static async getBrokerAccountWithCredentials(brokerAccountId: string) {
    try {
      const brokerAccount = await prisma.brokerAccount.findUnique({
        where: { id: brokerAccountId },
      });

      if (!brokerAccount) return null;

      const session = await this.getSession(brokerAccountId);

      const credentials: BrokerCredentials = {
        userId: brokerAccount.brokerUserId,
        apiKey: brokerAccount.apiKey ? decryptData(brokerAccount.apiKey) : undefined,
        apiSecret: brokerAccount.apiSecret ? decryptData(brokerAccount.apiSecret) : undefined,
        accessToken: session?.accessToken,
        refreshToken: session?.refreshToken || undefined,
      };

      return {
        brokerAccount,
        credentials,
        sessionExpired: session?.isExpired || false,
      };
    } catch (error) {
      console.error('Error getting broker account with credentials:', error);
      throw error;
    }
  }

  /**
   * Store encrypted credentials for broker account
   */
  static async storeCredentials(
    brokerAccountId: string,
    apiKey?: string,
    apiSecret?: string
  ): Promise<void> {
    try {
      const encryptedApiKey = apiKey ? encryptData(apiKey) : null;
      const encryptedApiSecret = apiSecret ? encryptData(apiSecret) : null;

      await prisma.brokerAccount.update({
        where: { id: brokerAccountId },
        data: {
          apiKey: encryptedApiKey,
          apiSecret: encryptedApiSecret,
        },
      });
    } catch (error) {
      console.error('Error storing credentials:', error);
      throw error;
    }
  }
}
