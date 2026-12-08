import { BadRequestException } from '@nestjs/common';

export interface PaginationInput {
  readonly page: number;
  readonly limit: number;
}

export interface PaginatedResult<T> {
  readonly items: T[];

  readonly pagination: {
    readonly page: number;
    readonly limit: number;
    readonly total: number;
    readonly totalPages: number;
    readonly hasNext: boolean;
    readonly hasPrevious: boolean;
  };
}

export function getPagination(input: PaginationInput): {
  skip: number;
  take: number;
} {
  if (
    !Number.isSafeInteger(input.page) ||
    input.page < 1 ||
    input.page > 1000 ||
    !Number.isSafeInteger(input.limit) ||
    input.limit < 1 ||
    input.limit > 100
  ) {
    throw new BadRequestException('Invalid pagination parameters');
  }

  return {
    skip: (input.page - 1) * input.limit,
    take: input.limit,
  };
}

export function createPaginatedResult<T>(
  items: T[],
  total: number,
  input: PaginationInput,
): PaginatedResult<T> {
  getPagination(input);

  const totalPages = Math.ceil(total / input.limit);

  return {
    items,

    pagination: {
      page: input.page,
      limit: input.limit,
      total,
      totalPages,
      hasNext: input.page < totalPages,
      hasPrevious: input.page > 1 && total > 0,
    },
  };
}
