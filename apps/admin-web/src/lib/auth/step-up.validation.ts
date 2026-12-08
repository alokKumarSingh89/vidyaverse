export const STEP_UP_OPERATIONS = [
  'ASSIGN_ROLE',
  'REVOKE_ROLE',
] as const;

export type StepUpOperation =
  (typeof STEP_UP_OPERATIONS)[number];

export interface RoleOperation {
  targetUserId: string;
  roleCode: string;
  operation: StepUpOperation;
}

export interface ChallengeInput extends RoleOperation {
  password: string;
}

export interface VerificationInput extends RoleOperation {
  challengeId: string;
  otp: string;
}

export function isUuid(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

function isRecord(
  value: unknown,
): value is Record<string, unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value)
  );
}

export function parseRoleOperation(
  value: unknown,
): RoleOperation | null {
  if (!isRecord(value)) return null;

  if (
    !isUuid(value.targetUserId) ||
    typeof value.roleCode !== 'string' ||
    !/^[A-Z][A-Z_]{1,63}$/.test(value.roleCode) ||
    (
      value.operation !== 'ASSIGN_ROLE' &&
      value.operation !== 'REVOKE_ROLE'
    )
  ) {
    return null;
  }

  return {
    targetUserId: value.targetUserId,
    roleCode: value.roleCode,
    operation: value.operation,
  };
}

export function parseChallengeInput(
  value: unknown,
): ChallengeInput | null {
  if (!isRecord(value)) return null;

  const operation = parseRoleOperation(value);

  if (
    !operation ||
    Object.keys(value).length !== 4 ||
    typeof value.password !== 'string' ||
    value.password.length === 0 ||
    value.password.length > 1024
  ) {
    return null;
  }

  return {
    ...operation,
    password: value.password,
  };
}

export function parseVerificationInput(
  value: unknown,
): VerificationInput | null {
  if (!isRecord(value)) return null;

  const operation = parseRoleOperation(value);

  if (
    !operation ||
    Object.keys(value).length !== 5 ||
    !isUuid(value.challengeId) ||
    typeof value.otp !== 'string' ||
    !/^[0-9]{6}$/.test(value.otp)
  ) {
    return null;
  }

  return {
    ...operation,
    challengeId: value.challengeId,
    otp: value.otp,
  };
}
