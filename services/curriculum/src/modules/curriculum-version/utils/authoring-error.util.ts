import { ConflictException, HttpException, ServiceUnavailableException } from '@nestjs/common';

import { Prisma } from '../../../generated/prisma/client.js';

export function throwAuthoringError(error: unknown): never {
  if (error instanceof HttpException) {
    throw error;
  }

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    if (error.code === 'P2002') {
      throw new ConflictException('A resource with the same unique identifier already exists');
    }

    if (error.code === 'P2003') {
      throw new ConflictException('The referenced curriculum resource is unavailable');
    }
  }

  throw new ServiceUnavailableException('Curriculum authoring operation unavailable');
}
