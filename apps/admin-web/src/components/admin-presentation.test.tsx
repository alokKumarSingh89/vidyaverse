import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { AdminDataTable } from './admin-data-table';
import { AdminStatusIndicator } from './admin-status-indicator';
import { AdminFormSection } from './admin-form-section';
import { AdminEmptyState } from './admin-empty-state';
import { AdminTablePagination } from './admin-table-pagination';

afterEach(cleanup);

describe('AdminStatusIndicator', () => {
  it.each([
    ['ACTIVE', 'Active'],
    ['INACTIVE', 'Inactive'],
    ['ARCHIVED', 'Archived'],
    ['UNDER_REVIEW', 'Under review'],
    ['PUBLISHED', 'Published'],
    ['SUSPENDED', 'Suspended'],
  ])('renders %s as readable text', (status, label) => {
    render(<AdminStatusIndicator status={status} />);

    expect(screen.getByText(label)).toBeTruthy();
  });

  it('supports unknown lifecycle statuses', () => {
    render(<AdminStatusIndicator status="CUSTOM_STATUS" />);

    expect(screen.getByText('Custom status')).toBeTruthy();
  });
});

describe('AdminDataTable', () => {
  const records = [
    { id: '1', name: 'CBSE', programs: 4 },
    { id: '2', name: 'CISCE', programs: 0 },
  ];

  it('renders semantic table headers', () => {
    render(
      <AdminDataTable
        label="Academic authorities"
        records={records}
        getKey={(record) => record.id}
        columns={[
          {
            key: 'name',
            label: 'Authority',
            render: (record) => record.name,
          },
          {
            key: 'programs',
            label: 'Programs',
            align: 'right',
            render: (record) => record.programs,
          },
        ]}
        emptyState={<p>No records</p>}
      />,
    );

    expect(screen.getByRole('columnheader', { name: 'Authority' })).toBeTruthy();

    expect(screen.getByRole('columnheader', { name: 'Programs' })).toBeTruthy();

    expect(screen.getAllByText('CBSE').length).toBeGreaterThan(0);
  });

  it('renders an empty state without a table', () => {
    render(
      <AdminDataTable
        label="Academic authorities"
        records={[]}
        columns={[]}
        getKey={() => 'unused'}
        emptyState={<p>No records</p>}
      />,
    );

    expect(screen.getByText('No records')).toBeTruthy();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('AdminFormSection', () => {
  it('renders grouped form controls', () => {
    render(
      <AdminFormSection title="Basic information" description="Enter the record information.">
        <label htmlFor="test-name">Name</label>
        <input id="test-name" />
      </AdminFormSection>,
    );

    expect(screen.getByRole('heading', { name: 'Basic information' })).toBeTruthy();

    expect(screen.getByLabelText('Name')).toBeTruthy();
  });
});

describe('AdminEmptyState', () => {
  it('renders contextual recovery actions', () => {
    render(
      <AdminEmptyState
        title="No matching records"
        description="Change your filters."
        actions={<button type="button">Reset filters</button>}
      />,
    );

    expect(screen.getByText('No matching records')).toBeTruthy();

    expect(screen.getByRole('button', { name: 'Reset filters' })).toBeTruthy();
  });
});

describe('AdminTablePagination', () => {
  it('renders the first page range', () => {
    render(
      <AdminTablePagination page={1} limit={20} total={45} totalPages={3} nextHref="?page=2" />,
    );

    expect(screen.getByText('Showing 1–20 of 45 records')).toBeTruthy();

    const previous = screen.getByRole('button', { name: 'Previous page' }) as HTMLButtonElement;

    expect(previous.disabled).toBe(true);

    expect(screen.getByRole('link', { name: 'Next page' }).getAttribute('href')).toBe('?page=2');
  });

  it('renders the final partial page', () => {
    render(
      <AdminTablePagination page={3} limit={20} total={45} totalPages={3} previousHref="?page=2" />,
    );

    expect(screen.getByText('Showing 41–45 of 45 records')).toBeTruthy();

    const next = screen.getByRole('button', { name: 'Next page' }) as HTMLButtonElement;

    expect(next.disabled).toBe(true);
  });

  it('handles zero records', () => {
    render(<AdminTablePagination page={1} limit={20} total={0} totalPages={0} />);

    expect(screen.getByText('Showing 0–0 of 0 records')).toBeTruthy();
  });
});
