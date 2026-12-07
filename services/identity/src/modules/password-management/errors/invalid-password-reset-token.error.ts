import { PASSWORD_RESET_POLICY } from '../constants/password-reset.constants.js';

export class InvalidPasswordResetTokenError extends Error {
  constructor() {
    super(PASSWORD_RESET_POLICY.invalidTokenMessage);

    this.name = 'InvalidPasswordResetTokenError';
  }
}
