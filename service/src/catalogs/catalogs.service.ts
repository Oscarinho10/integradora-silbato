import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCatalogDto, UpdateCatalogDto } from './dto/catalog.dto';

export type CatalogType =
  'categories' | 'venues' | 'event-types' | 'match-statuses' | 'sanction-types';

type CatalogDelegate = {
  findMany(args?: unknown): Promise<unknown[]>;
  findUnique(args: unknown): Promise<unknown | null>;
  create(args: unknown): Promise<unknown>;
  update(args: unknown): Promise<unknown>;
  delete(args: unknown): Promise<unknown>;
};

const CODE_TYPES: CatalogType[] = [
  'event-types',
  'match-statuses',
  'sanction-types',
];

@Injectable()
export class CatalogsService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(type: CatalogType) {
    return this.delegate(type).findMany({
      orderBy: { name: 'asc' },
    });
  }

  async create(type: CatalogType, dto: CreateCatalogDto) {
    const data = this.buildData(type, dto, true);
    return this.delegate(type).create({ data });
  }

  async update(type: CatalogType, id: string, dto: UpdateCatalogDto) {
    const existing = await this.delegate(type).findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundException('Registro de catálogo no encontrado');
    }

    const data = this.buildData(type, dto, false);
    return this.delegate(type).update({ where: { id }, data });
  }

  async remove(type: CatalogType, id: string) {
    try {
      return await this.delegate(type).delete({ where: { id } });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2003'
      ) {
        throw new ConflictException(
          'No se puede eliminar: el registro está en uso',
        );
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Registro de catálogo no encontrado');
      }

      throw error;
    }
  }

  private delegate(type: CatalogType): CatalogDelegate {
    const delegates: Record<CatalogType, CatalogDelegate> = {
      categories: this.prisma.category as unknown as CatalogDelegate,
      venues: this.prisma.venue as unknown as CatalogDelegate,
      'event-types': this.prisma.eventType as unknown as CatalogDelegate,
      'match-statuses': this.prisma.matchStatus as unknown as CatalogDelegate,
      'sanction-types': this.prisma.sanctionType as unknown as CatalogDelegate,
    };

    const delegate = delegates[type];

    if (!delegate) {
      throw new BadRequestException('Catálogo no válido');
    }

    return delegate;
  }

  private buildData(
    type: CatalogType,
    dto: CreateCatalogDto | UpdateCatalogDto,
    isCreate: boolean,
  ) {
    const data: Record<string, unknown> = {};

    if (dto.name !== undefined) {
      data.name = dto.name;
    }

    if (dto.active !== undefined) {
      data.active = dto.active;
    }

    if (type === 'categories' && dto.description !== undefined) {
      data.description = dto.description;
    }

    if (type === 'venues') {
      if (dto.address !== undefined) data.address = dto.address;
      if (dto.city !== undefined) data.city = dto.city;
    }

    if (CODE_TYPES.includes(type)) {
      if (dto.code !== undefined) {
        data.code = dto.code;
      } else if (isCreate && dto.name) {
        data.code = this.slugify(dto.name);
      }
    }

    return data;
  }

  private slugify(value: string): string {
    return value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }
}
