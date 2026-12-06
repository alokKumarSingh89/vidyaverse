export interface RegistrationResponseDto {
  status: 'ACCEPTED';

  message: string;
}

export const REGISTRATION_RESPONSE: Readonly<RegistrationResponseDto> = {
  status: 'ACCEPTED',

  message:
    'Your registration request has been received. ' +
    'Account verification is required before signing in.',
};
