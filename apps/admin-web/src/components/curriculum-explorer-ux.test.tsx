import { cleanup, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { AdminBreadcrumbs } from './admin-breadcrumbs';
import { curriculumBreadcrumbs } from './curriculum-breadcrumbs';
import { CurriculumVersionStatus } from './curriculum-version-status';
import { CurriculumAuthoringForm } from './curriculum-authoring-form';

import { ExplorerPanel, ExplorerRows, ExplorerStat } from './curriculum-explorer';

afterEach(cleanup);

const curriculumId = '11111111-1111-4111-8111-111111111111';
const versionId = '22222222-2222-4222-8222-222222222222';
const conceptId = '33333333-3333-4333-8333-333333333333';

const versions = `/curricula/${curriculumId}/versions`;
const version = `${versions}/${versionId}`;

const context = {
  curriculumId,
  versionId,
  versionTitle: 'Grade 6 Mathematics',
};

describe('Curriculum breadcrumb hierarchy', () => {
  it('provides the curriculum root navigation', () => {
    expect(curriculumBreadcrumbs()).toEqual([
      { label: 'Workspace', href: '/' },
      { label: 'Curriculum', href: '/curricula' },
    ]);
  });

  it('links to the curriculum versions page', () => {
    const items = curriculumBreadcrumbs({ curriculumId });

    expect(items.at(-1)).toEqual({
      label: 'Versions',
      href: versions,
    });
  });

  it('includes the actual version title', () => {
    const items = curriculumBreadcrumbs(context);

    expect(items.at(-1)).toEqual({
      label: 'Grade 6 Mathematics',
      href: version,
    });
  });

  it('includes learning unit navigation', () => {
    const items = curriculumBreadcrumbs({
      ...context,
      section: 'units',
    });

    expect(items.at(-1)).toEqual({
      label: 'Learning units',
      href: `${version}/units`,
    });
  });

  it('includes the parent concept when creating an objective', () => {
    const items = curriculumBreadcrumbs({
      ...context,
      section: 'concepts',
      conceptId,
      conceptTitle: 'Triangles',
      current: 'Create learning objective',
    });

    render(<AdminBreadcrumbs items={items} />);

    expect(screen.getByRole('link', { name: 'Triangles' })).toHaveAttribute(
      'href',
      `${version}/concepts/${conceptId}`,
    );

    expect(screen.getByText('Create learning objective')).toHaveAttribute('aria-current', 'page');
  });

  it('marks the current section without creating a self-link', () => {
    render(
      <AdminBreadcrumbs
        items={curriculumBreadcrumbs({
          ...context,
          section: 'concepts',
        })}
      />,
    );

    expect(
      screen.queryByRole('link', {
        name: 'Learning concepts',
      }),
    ).not.toBeInTheDocument();

    expect(screen.getByText('Learning concepts')).toHaveAttribute('aria-current', 'page');
  });
});

describe('Curriculum version status', () => {
  it('renders draft status', () => {
    render(<CurriculumVersionStatus status="DRAFT" />);

    expect(screen.getByText('Draft')).toBeInTheDocument();
  });

  it('renders published status', () => {
    render(<CurriculumVersionStatus status="PUBLISHED" />);

    expect(screen.getByText('Published')).toBeInTheDocument();
  });

  it('formats multi-word status values', () => {
    render(<CurriculumVersionStatus status="CHANGES_REQUESTED" />);

    expect(screen.getByText('Changes requested')).toBeInTheDocument();
  });

  it('handles an unfamiliar status without crashing', () => {
    render(<CurriculumVersionStatus status="FUTURE_STATUS" />);

    expect(screen.getByText('Future status')).toBeInTheDocument();
  });
});

describe('Curriculum explorer UX', () => {
  it('uses shared breadcrumbs and a single page heading', () => {
    render(
      <ExplorerPanel
        title="Learning units"
        back={version}
        breadcrumbs={curriculumBreadcrumbs({
          ...context,
          section: 'units',
        })}
      >
        <p>Content</p>
      </ExplorerPanel>,
    );

    expect(screen.getByRole('navigation', { name: 'Breadcrumb' })).toBeInTheDocument();

    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
  });

  it('renders contextual page actions and back navigation', () => {
    render(
      <ExplorerPanel
        title="Learning units"
        back={version}
        backLabel="Version details"
        actions={<button type="button">Create learning unit</button>}
      >
        <p>Content</p>
      </ExplorerPanel>,
    );

    expect(screen.getByRole('link', { name: 'Version details' })).toHaveAttribute('href', version);

    expect(screen.getByRole('button', { name: 'Create learning unit' })).toBeInTheDocument();
  });

  it('supports semantic status indicators inside statistics', () => {
    render(<ExplorerStat label="Status" value={<CurriculumVersionStatus status="DRAFT" />} />);

    expect(screen.getByText('Status')).toBeInTheDocument();
    expect(screen.getByText('Draft')).toBeInTheDocument();
  });

  it('supports contextual empty states', () => {
    render(
      <ExplorerRows
        empty
        emptyTitle="No learning units yet"
        emptyDescription="Create the first learning unit."
      >
        <li>Hidden record</li>
      </ExplorerRows>,
    );

    expect(
      screen.getByRole('heading', {
        name: 'No learning units yet',
      }),
    ).toBeInTheDocument();

    expect(screen.getByText('Create the first learning unit.')).toBeInTheDocument();

    expect(screen.queryByText('Hidden record')).not.toBeInTheDocument();
  });
});

describe('Curriculum authoring UX', () => {
  const action = vi.fn(async () => ({}));

  it('uses the shared bounded form layout', () => {
    const { container } = render(
      <CurriculumAuthoringForm kind="curriculum" action={action} cancelHref="/curricula" />,
    );

    expect(container.querySelector('form')).toHaveClass('vv-form-wide');
  });

  it('provides accessible help text for the program course selector', () => {
    render(<CurriculumAuthoringForm kind="curriculum" action={action} cancelHref="/curricula" />);

    expect(
      screen.getByRole('combobox', {
        name: 'Program course',
      }),
    ).toHaveAccessibleDescription(
      'Select the academic program course associated with this curriculum.',
    );
  });

  it('prevents curriculum creation when no active courses are available', () => {
    render(
      <CurriculumAuthoringForm
        kind="curriculum"
        action={action}
        cancelHref="/curricula"
        courses={[]}
      />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Create curriculum',
      }),
    ).toBeDisabled();

    expect(
      screen.getByText('No active courses match the selected academic filters.'),
    ).toBeInTheDocument();
  });

  it('prevents concept creation without learning units', () => {
    render(
      <CurriculumAuthoringForm kind="concept" action={action} cancelHref={`${version}/concepts`} />,
    );

    expect(
      screen.getByRole('button', {
        name: 'Create learning concept',
      }),
    ).toBeDisabled();

    expect(
      screen.getByText('Create a learning unit before adding a learning concept.'),
    ).toBeInTheDocument();
  });

  it('allows concept creation when learning units are available', () => {
    render(
      <CurriculumAuthoringForm
        kind="concept"
        action={action}
        cancelHref={`${version}/concepts`}
        units={[{ value: 'unit-1', label: 'Geometry' }]}
      />,
    );

    const select = screen.getByRole('combobox', {
      name: 'Learning unit',
    });

    expect(within(select).getByRole('option', { name: 'Geometry' })).toHaveValue('unit-1');

    expect(
      screen.getByRole('button', {
        name: 'Create learning concept',
      }),
    ).toBeEnabled();
  });

  it('preserves contextual cancel navigation', () => {
    render(
      <CurriculumAuthoringForm
        kind="objective"
        action={action}
        cancelHref={`${version}/concepts/${conceptId}`}
      />,
    );

    expect(screen.getByRole('link', { name: 'Cancel' })).toHaveAttribute(
      'href',
      `${version}/concepts/${conceptId}`,
    );
  });
});
