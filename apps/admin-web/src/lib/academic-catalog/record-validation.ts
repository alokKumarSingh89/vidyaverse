import { getResourceConfig, type ManagedResource, type ResourceConfig } from './resource-config';

export type CatalogValue = string | number | null;

export type CatalogRecordInput = Record<string, CatalogValue>;

export type CatalogValidationResult =
  | {
      readonly success: true;
      readonly data: CatalogRecordInput;
    }
  | {
      readonly success: false;
      readonly error: string;
    };

export function isRecordId(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
  );
}

export function isSafeWebsite(value: string): boolean {
  try {
    const url = new URL(value);

    return (
      ['http:', 'https:'].includes(url.protocol) &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password
    );
  } catch {
    return false;
  }
}

export function parseCatalogRecord(
  resource: ManagedResource,
  form: FormData,
): CatalogValidationResult {
  const config = getResourceConfig(resource);

  const data: CatalogRecordInput = {};

  for (const field of config.fields) {
    const values = form.getAll(field.name);

    if (values.length > 1) {
      return {
        success: false,
        error: `${field.label} must be submitted only once.`,
      };
    }

    const raw = values[0];

    if (raw !== undefined && typeof raw !== 'string') {
      return {
        success: false,
        error: `${field.label} must contain valid text.`,
      };
    }

    let value = raw?.normalize('NFC').trim() ?? '';

    if (field.name === 'code') {
      value = value.toUpperCase();
    }

    if (!value) {
      if (field.required) {
        return {
          success: false,
          error: `${field.label} is required.`,
        };
      }

      data[field.name] = null;
      continue;
    }

    if (field.maxLength !== undefined && value.length > field.maxLength) {
      return {
        success: false,
        error: `${field.label} exceeds its maximum length.`,
      };
    }

    if (field.name === 'code' && !/^[A-Z0-9][A-Z0-9_-]{0,49}$/.test(value)) {
      return {
        success: false,
        error: 'Code contains unsupported characters.',
      };
    }

    if (field.kind === 'number') {
      const number = Number(value);
      const places = field.decimalPlaces ?? 0;

      const pattern = places === 0 ? /^[0-9]+$/ : new RegExp(`^[0-9]+(?:\\.[0-9]{1,${places}})?$`);

      if (
        !pattern.test(value) ||
        !Number.isFinite(number) ||
        (places === 0 && !Number.isSafeInteger(number)) ||
        (field.min !== undefined && number < field.min) ||
        (field.max !== undefined && number > field.max)
      ) {
        return {
          success: false,
          error:
            places === 0
              ? `${field.label} must be a valid integer.`
              : `${field.label} must be a valid number with up to ${places} decimal places.`,
        };
      }

      data[field.name] = number;
      continue;
    }

    if (field.kind === 'select' && !field.options?.some((option) => option.value === value)) {
      return {
        success: false,
        error: `Select a valid ${field.label.toLowerCase()}.`,
      };
    }

    if (field.kind === 'relation' && !isRecordId(value)) {
      return {
        success: false,
        error: `Select a valid ${field.label.toLowerCase()}.`,
      };
    }

    if (field.kind === 'url' && !isSafeWebsite(value)) {
      return {
        success: false,
        error: `${field.label} must be a valid HTTP or HTTPS URL.`,
      };
    }

    data[field.name] = value;
  }

  return { success: true, data };
}

export function initialCatalogValues(
  config: ResourceConfig,
  initial?: CatalogRecordInput,
): Record<string, string> {
  return Object.fromEntries(
    config.fields.map((field) => [
      field.name,
      String(initial?.[field.name] ?? field.defaultValue ?? ''),
    ]),
  );
}

export function formatCatalogValue(value: CatalogValue | undefined): string {
  if (value === null || value === undefined || value === '') {
    return 'Not specified';
  }

  return String(value);
}
