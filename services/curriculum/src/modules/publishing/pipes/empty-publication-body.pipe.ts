import { BadRequestException, Injectable, type PipeTransform } from '@nestjs/common';

@Injectable()
export class EmptyPublicationBodyPipe implements PipeTransform<unknown, undefined> {
  transform(value: unknown): undefined {
    if (value === undefined) {
      return undefined;
    }

    if (
      value === null ||
      typeof value !== 'object' ||
      Array.isArray(value) ||
      Object.keys(value).length !== 0
    ) {
      throw new BadRequestException('Publication request body must be empty');
    }

    return undefined;
  }
}
