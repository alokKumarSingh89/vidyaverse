import { ConflictException, NotFoundException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client.js';

export function throwCatalogError(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    switch (error.code) {
      case 'P2002':
        throw new ConflictException('A record with this code already exists');

      case 'P2003':
        throw new ConflictException('This record is referenced by other academic records');

      case 'P2025':
        throw new NotFoundException('Academic catalog record not found');

      case 'P2034':
        throw new ConflictException('Concurrent modification detected. Please retry.');
    }
  }

  throw error;
}
