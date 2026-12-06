import {
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  ValidationPipe,
} from '@nestjs/common';

import { CurrentUser } from '../../authentication/decorators/current-user.decorator.js';

import type { AuthenticatedPrincipal } from '../../token/types/access-token.types.js';

import { ListDevicesQueryDto } from '../dto/device-management.dto.js';

import type {
  ListDevicesResponseDto,
  RevokeDeviceResponseDto,
} from '../dto/device-management.dto.js';

import { DeviceManagementService } from '../services/device-management.service.js';

@Controller('devices')
export class DeviceManagementController {
  constructor(
    @Inject(DeviceManagementService)
    private readonly devices: DeviceManagementService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  listDevices(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Query(
      new ValidationPipe({
        expectedType: ListDevicesQueryDto,

        transform: true,

        whitelist: true,

        forbidNonWhitelisted: true,

        forbidUnknownValues: true,

        transformOptions: {
          enableImplicitConversion: false,
        },

        validationError: {
          target: false,

          value: false,
        },
      }),
    )
    query: ListDevicesQueryDto,
  ): Promise<ListDevicesResponseDto> {
    return this.devices.listDevices(principal, query);
  }

  @Delete(':deviceId')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  revokeDevice(
    @CurrentUser()
    principal: AuthenticatedPrincipal,

    @Param('deviceId', new ParseUUIDPipe())
    deviceId: string,
  ): Promise<RevokeDeviceResponseDto> {
    return this.devices.revokeDevice(principal, deviceId);
  }
}
