import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';

import {
  describe,
  expect,
  it,
  vi,
} from 'vitest';

import { mockCatalogProvider } from '@/lib/public/mock-catalog';

import { EducationLevels } from './education-levels';

vi.mock('@/hooks/use-safe-reduced-motion', () => ({
  useSafeReducedMotion: () => true,
}));

describe('education-level discovery', () => {
  const levels = mockCatalogProvider.getCatalog().levels;

  function mount(locale: 'en' | 'hi' = 'en') {
    return render(
      <EducationLevels
        levels={levels}
        locale={locale}
      />,
    );
  }

  function getCarousel() {
    return screen.getByRole('region', {
      name: 'Education levels',
    });
  }

  it('renders all seven education stages', () => {
    mount();

    const carousel = within(getCarousel());

    expect(
      carousel.getAllByRole('article'),
    ).toHaveLength(7);

    expect(
      carousel.getByRole('heading', {
        name: 'Early learning',
      }),
    ).toBeVisible();

    expect(
      carousel.getByRole('heading', {
        name: 'Master’s',
      }),
    ).toBeVisible();
  });

  it('renders decorative photographs for every stage', () => {
    mount();

    const articles = within(
      getCarousel(),
    ).getAllByRole('article');

    expect(articles).toHaveLength(7);

    for (const article of articles) {
      const image = article.querySelector(
        'img.vv-pathways-photo',
      );

      expect(image).not.toBeNull();
      expect(image).toHaveAttribute('alt', '');

      expect(
        image?.getAttribute('src'),
      ).toContain('education-levels');
    }
  });

  it('highlights only the planned middle-school pilot', () => {
    mount();

    const articles = within(
      getCarousel(),
    ).getAllByRole('article');

    const pilotCards = articles.filter(
      (article) =>
        article.querySelector(
          '.vv-pathways-pilot-label',
        ) !== null,
    );

    expect(pilotCards).toHaveLength(1);

    expect(pilotCards[0]).toHaveAttribute(
      'data-stage',
      'middle',
    );

    expect(
      screen.getByText('Planned CBSE/NCERT pilot'),
    ).toBeVisible();
  });

  it('selects the planned pilot by default', () => {
    mount();

    const selected = getCarousel().querySelector(
      'article.is-selected',
    );

    expect(selected).toHaveAttribute(
      'data-stage',
      'middle',
    );

    expect(
      selected?.querySelector('button'),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('provides a subject action for the selected pilot', () => {
    mount();

    expect(
      screen.getByRole('link', {
        name: 'Explore planned subjects',
      }),
    ).toHaveAttribute('href', '#subjects');
  });

  it('supports selecting a future education pathway', async () => {
    mount();

    const earlyCard = getCarousel().querySelector(
      'article[data-stage="early"]',
    );

    expect(earlyCard).not.toBeNull();

    const button = within(
      earlyCard as HTMLElement,
    ).getByRole('button');

    fireEvent.click(button);

    expect(button).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await waitFor(() => {
      expect(
        screen.getByText('Future expansion'),
      ).toBeVisible();

      expect(
        screen.queryByRole('link', {
          name: 'Explore planned subjects',
        }),
      ).not.toBeInTheDocument();
    });
  });

  it('filters higher education pathways', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Higher education',
      }),
    );

    const articles = within(
      getCarousel(),
    ).getAllByRole('article');

    expect(articles).toHaveLength(2);

    expect(
      articles.map(
        (article) =>
          article.getAttribute('data-stage'),
      ),
    ).toEqual(['degree', 'masters']);
  });

  it('restores all pathways after filtering', () => {
    mount();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Higher education',
      }),
    );

    fireEvent.click(
      screen.getByRole('button', {
        name: 'All levels',
      }),
    );

    expect(
      within(getCarousel()).getAllByRole('article'),
    ).toHaveLength(7);
  });

  it('provides accessible pathway selection controls', () => {
    mount();

    const articles = within(
      getCarousel(),
    ).getAllByRole('article');

    for (const article of articles) {
      const button = within(article).getByRole(
        'button',
      );

      expect(button).toHaveAccessibleName();

      expect(button).toHaveAttribute(
        'aria-pressed',
      );
    }
  });

  it('localizes education stages and actions in Hindi', () => {
    mount('hi');

    const carousel = within(
      screen.getByRole('region', {
        name: 'शिक्षा स्तर',
      }),
    );

    expect(
      carousel.getByRole('heading', {
        name: 'मध्य विद्यालय',
      }),
    ).toBeVisible();

    expect(
      screen.getByRole('link', {
        name: 'प्रस्तावित विषय देखें',
      }),
    ).toHaveAttribute('href', '#subjects');
  });

  it('renders the empty state without pilot information', () => {
    render(
      <EducationLevels
        levels={[]}
        locale="en"
      />,
    );

    expect(
      screen.getByText('No items available.'),
    ).toBeVisible();

    expect(
      screen.queryByRole('article'),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('link', {
        name: 'Explore planned subjects',
      }),
    ).not.toBeInTheDocument();
  });
});
