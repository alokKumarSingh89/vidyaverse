export interface RevokeSessionInput {
  userId: string;
  sessionId: string;
}

export interface RevokeDeviceInput {
  userId: string;
  deviceId: string;
}

export interface SessionRevocationResult {
  revoked: boolean;
}

export interface BulkSessionRevocationResult {
  revokedSessions: number;
}

export interface DeviceRevocationResult {
  deviceRevoked: boolean;
  revokedSessions: number;
}
