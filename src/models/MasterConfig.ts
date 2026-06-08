export type BrokerName = 'ZERODHA';

export interface MasterConfig {
  broker_name: BrokerName;
  api_key: string;
  api_secret: string;
  access_token: string | null;
  updated_at: Date;
}

export const defaultMasterConfig: Omit<MasterConfig, 'api_key' | 'api_secret'> = {
  broker_name: 'ZERODHA',
  access_token: null,
  updated_at: new Date(),
};
