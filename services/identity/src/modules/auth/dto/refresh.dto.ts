import { IsString, Length, Matches } from 'class-validator';

import { REFRESH_TOKEN_POLICY } from '../../refresh-token/constants/refresh-token.constants.js';

export class RefreshDto {
  @IsString()
  @Length(
    REFRESH_TOKEN_POLICY.encodedTokenLength,
    REFRESH_TOKEN_POLICY.encodedTokenLength,
  )
  @Matches(/^[A-Za-z0-9_-]{43}$(?![\s\S])/)
  refreshToken!: string;
}
