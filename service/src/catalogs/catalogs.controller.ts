import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CatalogsService } from './catalogs.service';
import type { CatalogType } from './catalogs.service';
import { CreateCatalogDto, UpdateCatalogDto } from './dto/catalog.dto';
import { Roles } from '../common/decorators/roles.decorator';

@ApiTags('catalogs')
@ApiBearerAuth()
@Controller('catalogs')
export class CatalogsController {
  constructor(private readonly catalogsService: CatalogsService) {}

  @Get(':type')
  findAll(@Param('type') type: CatalogType) {
    return this.catalogsService.findAll(type);
  }

  @Post(':type')
  @Roles('superadmin')
  create(@Param('type') type: CatalogType, @Body() dto: CreateCatalogDto) {
    return this.catalogsService.create(type, dto);
  }

  @Patch(':type/:id')
  @Roles('superadmin')
  update(
    @Param('type') type: CatalogType,
    @Param('id') id: string,
    @Body() dto: UpdateCatalogDto,
  ) {
    return this.catalogsService.update(type, id, dto);
  }

  @Delete(':type/:id')
  @Roles('superadmin')
  remove(@Param('type') type: CatalogType, @Param('id') id: string) {
    return this.catalogsService.remove(type, id);
  }
}
