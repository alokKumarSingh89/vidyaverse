import {
  BadRequestException,
  Injectable,
  type PipeTransform,
} from '@nestjs/common';

import { RoleCode } from '../../../generated/prisma/enums.js';

const VALID_ROLE_CODES: ReadonlySet<string> = new Set(Object.values(RoleCode));

@Injectable()
export class RoleCodePipe implements PipeTransform<unknown, RoleCode> {
  transform(value: unknown): RoleCode {
    if (typeof value !== 'string' || !VALID_ROLE_CODES.has(value)) {
      throw new BadRequestException('Invalid role code');
    }

    return value as RoleCode;
  }
}
