import { Injectable, NotFoundException } from '@nestjs/common';

import type { Prisma } from '../../../generated/prisma/client.js';

@Injectable()
export class CurriculumLockRepository {
  async lockCurriculum(tx: Prisma.TransactionClient, curriculumId: string): Promise<void> {
    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM curricula
      WHERE id = ${curriculumId}::uuid
      FOR UPDATE
    `;

    if (rows.length !== 1) {
      throw new NotFoundException('Curriculum not found');
    }
  }

  async lockVersion(tx: Prisma.TransactionClient, versionId: string) {
    const reference = await tx.curriculumVersion.findUnique({
      where: { id: versionId },
      select: { curriculumId: true },
    });

    if (!reference) {
      throw new NotFoundException('Curriculum version not found');
    }

    await this.lockCurriculum(tx, reference.curriculumId);

    const rows = await tx.$queryRaw<{ id: string }[]>`
      SELECT id
      FROM curriculum_versions
      WHERE id = ${versionId}::uuid
        AND curriculum_id =
          ${reference.curriculumId}::uuid
      FOR UPDATE
    `;

    if (rows.length !== 1) {
      throw new NotFoundException('Curriculum version not found');
    }

    return tx.curriculumVersion.findUniqueOrThrow({
      where: { id: versionId },
    });
  }
}
