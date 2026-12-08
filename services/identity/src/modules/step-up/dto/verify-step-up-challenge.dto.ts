import { IsString, Matches } from 'class-validator';

export class VerifyStepUpChallengeDto {
  @IsString()
  @Matches(/^[0-9]{6}$/)
  otp!: string;
}
