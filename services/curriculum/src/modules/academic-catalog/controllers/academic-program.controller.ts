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

import { AcademicProgramQueryDto, SaveAcademicProgramDto } from '../dto/academic-program.dto.js';

import { AcademicProgramService } from '../services/academic-program.service.js';

const PERMISSIONS = ACADEMIC_CATALOG_PERMISSIONS['academic-programs'];

@Controller('academic-catalog/academic-programs')
export class AcademicProgramController {
  constructor(
    @Inject(AcademicProgramService)
    private readonly service: AcademicProgramService,
  ) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.read)
  list(@Query() query: AcademicProgramQueryDto) {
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
  create(@Body() input: SaveAcademicProgramDto) {
    return this.service.create(input);
  }

  @Put(':id')
  @Header('Cache-Control', 'no-store')
  @Authorize(PERMISSIONS.update)
  update(@Param('id', ParseUUIDPipe) id: string, @Body() input: SaveAcademicProgramDto) {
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
