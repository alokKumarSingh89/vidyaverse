import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';

import { Authorize } from '../../authorization/decorators/authorize.decorator.js';

import { ACADEMIC_CATALOG_PERMISSIONS } from '../constants/academic-catalog-permissions.constants.js';

import {
  AcademicAuthorityQueryDto,
  SaveAcademicAuthorityDto,
} from '../dto/academic-authority.dto.js';

import { AcademicAuthorityService } from '../services/academic-authority.service.js';

const PERMISSIONS = ACADEMIC_CATALOG_PERMISSIONS['academic-authorities'];

@Controller('academic-catalog/academic-authorities')
export class AcademicAuthorityController {
  constructor(
    @Inject(AcademicAuthorityService)
    private readonly service: AcademicAuthorityService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  list(@Query() query: AcademicAuthorityQueryDto) {
    return this.service.list(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.create)
  create(@Body() input: SaveAcademicAuthorityDto) {
    return this.service.create(input);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.update)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: SaveAcademicAuthorityDto) {
    return this.service.update(id, input);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Authorize(PERMISSIONS.delete)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.service.remove(id);
  }
}
