import type { ClientType } from '../../../generated/prisma/enums.js';

export interface RegisterDeviceInput {
  userId: string;
  clientId: string;
  clientType: ClientType;
  displayName?: string;
}

export interface NormalizedDeviceInput {
  userId: string;
  clientId: string;
  clientType: ClientType;
  displayName: string | null;
}
