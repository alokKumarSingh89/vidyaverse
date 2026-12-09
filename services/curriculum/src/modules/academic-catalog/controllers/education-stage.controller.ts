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

import { EducationSystemQueryDto } from '../dto/education-system.dto.js';

import { SaveEducationStageDto } from '../dto/education-stage.dto.js';

import { EducationStageService } from '../services/education-stage.service.js';

const PERMISSIONS = ACADEMIC_CATALOG_PERMISSIONS['education-stages'];

@Controller('academic-catalog/education-stages')
export class EducationStageController {
  constructor(
    @Inject(EducationStageService)
    private readonly service: EducationStageService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  list(@Query() query: EducationSystemQueryDto) {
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
  create(@Body() input: SaveEducationStageDto) {
    return this.service.create(input);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.update)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: SaveEducationStageDto) {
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
