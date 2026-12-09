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

import { EducationSystemQueryDto, SaveEducationSystemDto } from '../dto/education-system.dto.js';

import { EducationSystemService } from '../services/education-system.service.js';

const PERMISSIONS = ACADEMIC_CATALOG_PERMISSIONS['education-systems'];

@Controller('academic-catalog/education-systems')
export class EducationSystemController {
  constructor(
    @Inject(EducationSystemService)
    private readonly systems: EducationSystemService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  list(@Query() query: EducationSystemQueryDto) {
    return this.systems.list(query);
  }

  @Get(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.systems.get(id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.create)
  create(@Body() input: SaveEducationSystemDto) {
    return this.systems.create(input);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.update)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: SaveEducationSystemDto) {
    return this.systems.update(id, input);
  }

  @Delete(':id')
  @Header('Cache-Control', 'no-store')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Authorize(PERMISSIONS.delete)
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.systems.remove(id);
  }
}
