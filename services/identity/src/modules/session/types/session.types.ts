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
