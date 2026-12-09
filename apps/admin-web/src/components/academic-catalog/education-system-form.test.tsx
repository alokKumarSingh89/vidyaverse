import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { EducationSystemForm } from './education-system-form';
import { CatalogRecordActions } from './catalog-record-actions';

import type { CatalogFormAction, EducationSystemInput } from '@/lib/auth/academic-catalog';

afterEach(cleanup);

const initial: EducationSystemInput = {
  code: 'IN',
  name: 'Indian Education System',
  countryCode: 'IN',
  description: 'National education system.',
  status: 'ACTIVE',
};

function createAction() {
  return vi.fn<CatalogFormAction>().mockResolvedValue({});
}

describe('EducationSystemForm', () => {
  it('renders the shared form sections', () => {
    render(
      <EducationSystemForm
        action={createAction()}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    expect(
      screen.getByRole('heading', {
        name: 'Basic information',
      }),
    ).toBeTruthy();

    expect(
      screen.getByRole('heading', {
        name: 'Additional information',
      }),
    ).toBeTruthy();
  });

  it('renders the create action for a new system', () => {
    render(
      <EducationSystemForm
        action={createAction()}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Create education system',
      }),
    ).toBeTruthy();
  });

  it('populates existing values in edit mode', () => {
    render(
      <EducationSystemForm
        initial={initial}
        action={createAction()}
        cancelHref="/academic-catalog/education-systems/1"
      />,
    );

    expect((screen.getByLabelText('System name *') as HTMLInputElement).value).toBe(
      'Indian Education System',
    );

    expect((screen.getByLabelText('System code *') as HTMLInputElement).value).toBe('IN');

    expect((screen.getByLabelText('Status *') as HTMLSelectElement).value).toBe('ACTIVE');

    expect(screen.getByRole('button', { name: 'Save changes' })).toBeTruthy();
  });

  it('normalizes system and country codes to uppercase', () => {
    render(
      <EducationSystemForm
        action={createAction()}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    const code = screen.getByLabelText('System code *') as HTMLInputElement;

    const country = screen.getByLabelText('Country code') as HTMLInputElement;

    fireEvent.change(code, {
      target: { value: 'india' },
    });

    fireEvent.change(country, {
      target: { value: 'in' },
    });

    expect(code.value).toBe('INDIA');
    expect(country.value).toBe('IN');
  });

  it('updates the description character count', () => {
    render(
      <EducationSystemForm
        action={createAction()}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    fireEvent.change(screen.getByLabelText('Description'), {
      target: { value: 'India' },
    });

    expect(screen.getByText('5 / 2000')).toBeTruthy();
  });

  it('preserves the configured cancel destination', () => {
    render(
      <EducationSystemForm
        action={createAction()}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    expect(screen.getByRole('link', { name: 'Cancel' }).getAttribute('href')).toBe(
      '/academic-catalog/education-systems',
    );
  });

  it('renders the server validation error', async () => {
    const action = createAction().mockResolvedValue({
      error: 'The code already exists.',
    });

    render(
      <EducationSystemForm
        initial={initial}
        action={action}
        cancelHref="/academic-catalog/education-systems"
      />,
    );

    const name = screen.getByLabelText('System name *');

    fireEvent.change(name, {
      target: { value: 'Updated education system' },
    });

    fireEvent.submit(name.closest('form')!);

    expect(await screen.findByRole('alert')).toBeTruthy();

    expect(screen.getByText('The code already exists.')).toBeTruthy();

    expect((name as HTMLInputElement).value).toBe('Updated education system');
  });
});

describe('Education system record actions', () => {
  it('renders only the provided view action', () => {
    render(
      <CatalogRecordActions
        name="Indian Education System"
        viewHref="/academic-catalog/education-systems/1"
      />,
    );

    expect(
      screen.getByRole('link', {
        name: 'View Indian Education System',
      }),
    ).toBeTruthy();

    expect(
      screen.queryByRole('link', {
        name: 'Edit Indian Education System',
      }),
    ).toBeNull();

    expect(
      screen.queryByRole('button', {
        name: 'Delete Indian Education System',
      }),
    ).toBeNull();
  });

  it('disables deletion when dependent records exist', () => {
    render(
      <CatalogRecordActions
        name="Indian Education System"
        deleteAction={createAction()}
        deletionBlocked
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Delete Indian Education System',
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(true);
  });

  it('enables deletion when no dependent records exist', () => {
    render(
      <CatalogRecordActions
        name="International Education"
        deleteAction={createAction()}
        deletionBlocked={false}
      />,
    );

    const button = screen.getByRole('button', {
      name: 'Delete International Education',
    }) as HTMLButtonElement;

    expect(button.disabled).toBe(false);
  });
});
