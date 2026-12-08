import 'server-only';

import { listUnits } from './curriculum-client';

import { ServiceError } from './service-client';

export async function loadAuthoringUnits(
  token: string,
  versionId: string,
) {
  const options = new Map<
    string,
    { value: string; label: string }
  >();

  let page = 1;

  while (page <= 100) {
    const result = await listUnits(
      token,
      versionId,
      page,
    );

    for (const unit of result.items) {
      options.set(unit.id, {
        value: unit.id,
        label: `${unit.title} (${unit.code})`,
      });
    }

    if (!result.pagination.hasNext) {
      return [...options.values()];
    }

    page += 1;
  }

  throw new ServiceError(503);
}
