import { IsUUID } from 'class-validator';

export class GuardianConsentMutationDto {
  @IsUUID()
  policyVersionId!: string;
}
