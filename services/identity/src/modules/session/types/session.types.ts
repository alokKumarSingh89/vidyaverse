import type { Device, Session } from '../../../generated/prisma/client.js';

import type { RegisterDeviceInput } from './device.types.js';

export type CreateSessionInput = RegisterDeviceInput;

export interface CreatedSession {
  device: Device;
  session: Session;
}

export interface ValidateSessionInput {
  userId: string;
  sessionId: string;
}

export interface RevokeSessionInput {
  userId: string;
  sessionId: string;
}

export interface RevokeDeviceInput {
  userId: string;
  deviceId: string;
}

export interface SessionRevocationResult {
  revokedSessions: number;
}

export interface DeviceRevocationResult extends SessionRevocationResult {
  deviceRevoked: boolean;
}

export type RenewSessionInput = ValidateSessionInput;

export interface SessionExpirationResult {
  expiredSessions: number;
}
