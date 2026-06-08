export type WhiteLabelRole = 'CLIENT' | 'MASTER';
export type WhiteLabelStatus = 'ACTIVE' | 'INACTIVE';

export interface WhiteLabelUser {
  email: string;
  name?: string;
  role: WhiteLabelRole;
  status: WhiteLabelStatus;
  multiplier: number;
}

export const defaultWhiteLabelUser: Pick<WhiteLabelUser, 'role' | 'status' | 'multiplier'> = {
  role: 'CLIENT',
  status: 'ACTIVE',
  multiplier: 1.0,
};
