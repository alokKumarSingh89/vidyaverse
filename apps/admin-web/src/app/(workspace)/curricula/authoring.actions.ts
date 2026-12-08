'use server';

import { redirect } from 'next/navigation';

import { revalidatePath } from 'next/cache';

import {
  ADMIN_PERMISSION,
  hasPermission,
} from '@/lib/auth/permissions';

import type {
  AuthoringContext,
  AuthoringState,
} from '@/lib/auth/curriculum-authoring';

import {
  createCurriculum,
  createCurriculumVersion,
  createCurriculumUnit,
  createLearningConcept,
  createLearningObjective,
} from '@/lib/server/curriculum-authoring-client';

import {
  AuthoringValidationError,
  parseAuthoringForm,
  requireUuid,
} from '@/lib/server/curriculum-authoring-validation';

import { getVersion } from '@/lib/server/curriculum-client';

import { requireAdminSession } from '@/lib/server/session';

import { ServiceError } from '@/lib/server/service-client';

export async function submitAuthoring(
  context: AuthoringContext,
  _previous: AuthoringState,
  data: FormData,
): Promise<AuthoringState> {
  const session = await requireAdminSession();

  const permission =
    context.kind === 'curriculum' ||
    context.kind === 'version'
      ? ADMIN_PERMISSION.CURRICULUM_CREATE
      : ADMIN_PERMISSION.CURRICULUM_UPDATE;

  if (
    !hasPermission(
      session.principal.permissions,
      permission,
    )
  ) {
    return {
      error: 'You do not have permission to perform this operation.',
    };
  }

  let destination: string;

  try {
    const body = parseAuthoringForm(
      context.kind,
      data,
    );

    if (context.kind === 'curriculum') {
      const created = await createCurriculum(
        session.token,
        body,
      );

      destination =
        `/curricula/${created.id}/versions`;
    } else {
      const curriculumId = requireUuid(
        context.curriculumId,
        'curriculum',
      );

      const base =
        `/curricula/${curriculumId}/versions`;

      if (context.kind === 'version') {
        const created =
          await createCurriculumVersion(
            session.token,
            curriculumId,
            body,
          );

        destination = `${base}/${created.id}`;
      } else {
        const versionId = requireUuid(
          context.versionId,
          'version',
        );

        const version = await getVersion(
          session.token,
          versionId,
        );

        if (
          version.id !== versionId ||
          version.curriculumId !== curriculumId ||
          version.status !== 'DRAFT'
        ) {
          return {
            error: 'This curriculum version cannot be edited.',
          };
        }

        const versionPath = `${base}/${versionId}`;

        switch (context.kind) {
          case 'unit': {
            await createCurriculumUnit(
              session.token,
              versionId,
              body,
            );

            destination = `${versionPath}/units`;
            break;
          }

          case 'concept': {
            const created =
              await createLearningConcept(
                session.token,
                versionId,
                body,
              );

            destination =
              `${versionPath}/concepts/${created.id}`;
            break;
          }

          case 'objective': {
            const conceptId = requireUuid(
              context.conceptId,
              'concept',
            );

            await createLearningObjective(
              session.token,
              versionId,
              conceptId,
              body,
            );

            destination =
              `${versionPath}/concepts/${conceptId}`;
            break;
          }

          default:
            return {
              error: 'Unsupported authoring operation.',
            };
        }
      }
    }
  } catch (error) {
    if (error instanceof AuthoringValidationError) {
      return {
        error: error.message,
      };
    }

    if (error instanceof ServiceError) {
      switch (error.status) {
        case 400:
          return {
            error: 'Please check the submitted values.',
          };

        case 401:
        case 403:
          return {
            error: 'Authorization failed. Please sign in again if necessary.',
          };

        case 404:
          return {
            error: 'The selected resource no longer exists.',
          };

        case 409:
          return {
            error: 'The resource already exists or cannot be modified in its current state.',
          };

        default:
          return {
            error: 'Curriculum service is temporarily unavailable.',
          };
      }
    }

    throw error;
  }

  revalidatePath('/curricula', 'layout');

  redirect(destination);
}
