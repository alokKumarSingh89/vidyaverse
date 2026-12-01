import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  ValidationPipe,
} from '@nestjs/common';

import { RegisterDto } from './dto/register.dto.js';

import type { RegistrationResponseDto } from './dto/registration-response.dto.js';

import { RegistrationService } from './services/registration.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    @Inject(RegistrationService)
    private readonly registrationService: RegistrationService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.ACCEPTED)
  register(
    @Body(
      new ValidationPipe({
        expectedType: RegisterDto,
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
        forbidUnknownValues: true,
        validationError: {
          target: false,
          value: false,
        },
      }),
    )
    dto: RegisterDto,
  ): Promise<RegistrationResponseDto> {
    return this.registrationService.register(dto);
  }
}
