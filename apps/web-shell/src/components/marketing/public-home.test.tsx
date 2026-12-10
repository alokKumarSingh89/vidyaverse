import {
  render,
  screen,
  fireEvent,
  within,
  waitFor,
} from '@testing-library/react';

import {
  afterEach,
  beforeEach,
  describe,
  it,
  expect,
  vi,
} from 'vitest';

import { PublicHome } from './public-home';
import { mockCatalogProvider } from '@/lib/public/mock-catalog';

vi.mock('@/hooks/use-safe-reduced-motion', () => ({
  useSafeReducedMotion: () => true,
}));

describe('public homepage', () => {
  beforeEach(() => {
    const values = new Map<string, string>();

    const storage: Storage = {
      get length() {
        return values.size;
      },

      clear() {
        values.clear();
      },

      getItem(key: string) {
        return values.get(key) ?? null;
      },

      key(index: number) {
        return Array.from(values.keys())[index] ?? null;
      },

      removeItem(key: string) {
        values.delete(key);
      },

      setItem(key: string, value: string) {
        values.set(key, String(value));
      },
    };

    vi.stubGlobal('localStorage', storage);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function mount() {
    return render(
      <PublicHome
        catalog={mockCatalogProvider.getCatalog()}
      />,
    );
  }

  function showcase() {
    return within(
      screen.getByRole('region', {
        name: 'Interactive learning experiences',
      }),
    );
  }

  function laboratories(locale: 'en' | 'hi' = 'en') {
    return within(
      screen.getByRole('group', {
        name:
          locale === 'hi'
            ? 'इंटरैक्टिव प्रयोगशालाएँ'
            : 'Interactive laboratories',
      }),
    );
  }

  function companion() {
    return within(
      screen.getByRole('region', {
        name: 'Meet your AI learning companion.',
      }),
    );
  }

  function selectDemo(name: string) {
    fireEvent.click(
      showcase().getByRole('button', { name }),
    );
  }

  function changeLanguage(locale: 'en' | 'hi') {
    fireEvent.change(
      screen.getByRole('combobox', {
        name: 'Language',
      }),
      {
        target: { value: locale },
      },
    );
  }

  it('renders the product heading', () => {
    mount();

    const heading = screen.getByRole('heading', {
      level: 1,
    });

    expect(heading).toHaveTextContent(
      'Don’t just study it.',
    );

    expect(heading).toHaveTextContent(
      'Experience it.',
    );
  });

  it('renders the cube demonstration by default', () => {
    mount();

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();

    expect(
      showcase().getByRole('button', {
        name: '3D shapes',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('switches to geometry and back using carousel navigation', () => {
    mount();

    selectDemo('Next demo');

    expect(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      showcase().queryByRole('heading', {
        name: 'Explore a cube',
      }),
    ).not.toBeInTheDocument();

    selectDemo('Previous demo');

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('keeps inactive demonstration content inaccessible', () => {
    const { container } = mount();

    const model = container.querySelector(
      '.vv-learning-hero-model',
    );

    const geometry = container.querySelector(
      '.vv-learning-hero-geometry',
    );

    expect(model).not.toBeNull();
    expect(geometry).not.toBeNull();

    expect(model).not.toHaveAttribute('hidden');
    expect(geometry).toHaveAttribute('hidden');

    expect(
      showcase().queryByRole('slider', {
        name: 'Base',
      }),
    ).not.toBeInTheDocument();

    selectDemo('Geometry');

    expect(model).toHaveAttribute('hidden');
    expect(geometry).not.toHaveAttribute('hidden');

    expect(
      showcase().getByRole('slider', {
        name: 'Base',
      }),
    ).toBeVisible();

    expect(
      showcase().queryByRole('slider', {
        name: /Rotation/,
      }),
    ).not.toBeInTheDocument();
  });

  it('preserves geometry values when switching demonstrations', () => {
    mount();

    selectDemo('Geometry');

    fireEvent.change(
      showcase().getByRole('slider', {
        name: 'Base',
      }),
      {
        target: { value: '10' },
      },
    );

    selectDemo('3D shapes');
    selectDemo('Geometry');

    expect(
      showcase().getByRole('slider', {
        name: 'Base',
      }),
    ).toHaveValue('10');

    expect(
      showcase().getByText('25 cm²'),
    ).toBeVisible();
  });

  it('supports direct demonstration selection', () => {
    mount();

    selectDemo('Geometry');

    expect(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    selectDemo('3D shapes');

    expect(
      showcase().getByRole('button', {
        name: '3D shapes',
      }),
    ).toHaveAttribute('aria-pressed', 'true');

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('supports cube rotation, zoom and reset', () => {
    mount();

    const rotation = showcase().getByRole(
      'slider',
      { name: /Rotation/ },
    );

    const zoom = showcase().getByRole(
      'slider',
      { name: /Zoom/ },
    );

    fireEvent.change(rotation, {
      target: { value: '180' },
    });

    fireEvent.change(zoom, {
      target: { value: '1.5' },
    });

    expect(rotation).toHaveValue('180');
    expect(zoom).toHaveValue('1.5');

    selectDemo('Reset');

    expect(rotation).toHaveValue('25');
    expect(zoom).toHaveValue('1');
  });

  it('preserves cube controls when switching demonstrations', () => {
    mount();

    fireEvent.change(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
      {
        target: { value: '120' },
      },
    );

    selectDemo('Next demo');
    selectDemo('Previous demo');

    expect(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
    ).toHaveValue('120');
  });

  it('switches public content to Hindi', () => {
    mount();

    changeLanguage('hi');

    const heading = screen.getByRole('heading', {
      level: 1,
    });

    expect(heading).toHaveTextContent(
      'सिर्फ पढ़ें नहीं।',
    );

    expect(heading).toHaveTextContent(
      'अनुभव करें।',
    );

    const hero = within(
      screen.getByRole('region', {
        name: 'इंटरैक्टिव सीखने के अनुभव',
      }),
    );

    expect(
      hero.getByRole('heading', {
        name: 'घन को घुमाएँ',
      }),
    ).toBeVisible();
  });

  it('preserves the registration entry point', () => {
    mount();

    expect(
      screen.getByRole('link', {
        name: 'Start exploring',
      }),
    ).toHaveAttribute('href', '/register');
  });

  it('clearly labels the scripted AI preview', () => {
    mount();

    expect(
      companion().getByText(
        'Scripted preview · not live AI',
      ),
    ).toBeVisible();

    expect(
      companion().getByText(
        'No live AI requests',
      ),
    ).toBeVisible();
  });

  it('supports sample practice', async () => {
    mount();

    const ai = companion();

    fireEvent.click(
      within(
        ai.getByRole('group', {
          name: 'Learning mode',
        }),
      ).getByRole('button', {
        name: 'Practice',
      }),
    );

    const correctAnswer = await ai.findByRole(
      'button',
      {
        name: /3\/4/,
      },
    );

    fireEvent.click(correctAnswer);

    expect(correctAnswer).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    expect(
      ai.getByText('Well done!'),
    ).toBeVisible();
  });

  it('renders an accessible FAQ disclosure', () => {
    mount();

    const faq = within(
      screen.getByRole('region', {
        name: 'Frequently asked questions',
      }),
    );

    const question = faq.getByRole('button', {
      name: 'Is AI live?',
    });

    expect(question).toHaveAttribute(
      'aria-expanded',
      'false',
    );

    const panelId = question.getAttribute(
      'aria-controls',
    );

    expect(panelId).toBeTruthy();

    const panel = document.getElementById(
      panelId!,
    );

    expect(panel).not.toBeNull();

    expect(panel).toHaveAttribute(
      'aria-hidden',
      'true',
    );

    fireEvent.click(question);

    expect(question).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    expect(panel).toHaveAttribute(
      'aria-hidden',
      'false',
    );

    fireEvent.click(question);

    expect(question).toHaveAttribute(
      'aria-expanded',
      'false',
    );
  });

  it('launches geometry from its laboratory card', () => {
    mount();

    fireEvent.click(
      laboratories().getByRole('link', {
        name: 'Launch Geometry laboratory demo',
      }),
    );

    expect(
      showcase().getByRole('heading', {
        name: 'Area of a triangle',
      }),
    ).toBeVisible();

    expect(
      showcase().getByRole('button', {
        name: 'Geometry',
      }),
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('launches the cube from its laboratory card', () => {
    mount();

    selectDemo('Geometry');

    fireEvent.click(
      laboratories().getByRole('link', {
        name: 'Launch 3D shapes demo',
      }),
    );

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('preserves cube state when launching laboratory cards', () => {
    mount();

    fireEvent.change(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
      {
        target: { value: '180' },
      },
    );

    fireEvent.click(
      laboratories().getByRole('link', {
        name: 'Launch Geometry laboratory demo',
      }),
    );

    fireEvent.click(
      laboratories().getByRole('link', {
        name: 'Launch 3D shapes demo',
      }),
    );

    expect(
      showcase().getByRole('slider', {
        name: /Rotation/,
      }),
    ).toHaveValue('180');
  });

  it('renders future laboratories without launch actions', () => {
    mount();

    const labs = laboratories();

    expect(
      labs.getAllByText('Future experience'),
    ).toHaveLength(1);

    const anatomy = labs.getByRole('heading', {
      name: 'Human anatomy',
    }).closest('article');

    expect(anatomy).not.toBeNull();

    const card = within(anatomy!);

    expect(
      card.getByText('Future experience'),
    ).toBeVisible();

    expect(
      card.queryByRole('link'),
    ).not.toBeInTheDocument();
  });

  it('renders preview images for every laboratory', () => {
    mount();

    const labs = laboratories();

    expect(
      labs.getAllByRole('img'),
    ).toHaveLength(4);

    for (const name of [
      'Geometry laboratory',
      '3D shapes',
      'Solar system',
      'Human anatomy',
    ]) {
      expect(
        labs.getByRole('img', { name }),
      ).toHaveClass('vv-discovery-lab-image');
    }

    expect(
      labs.getAllByRole('article'),
    ).toHaveLength(4);

    expect(
      labs.queryByRole('heading', {
        name: /^Discover$/,
      }),
    ).not.toBeInTheDocument();
  });

  it('localizes laboratory content and launch actions', () => {
    mount();

    changeLanguage('hi');

    const labs = laboratories('hi');

    expect(
      labs.getByRole('heading', {
        name: 'ज्यामिति प्रयोगशाला',
      }),
    ).toBeVisible();

    expect(
      labs.getByRole('link', {
        name: 'ज्यामिति प्रयोगशाला का डेमो देखें',
      }),
    ).toHaveAttribute('href', '#hero-demo');
  });

  it('supports all four hero demonstrations', () => {
    mount();

    const tabs = within(
      showcase().getByRole('group', {
        name: 'Select demonstration',
      }),
    );

    expect(
      tabs.getAllByRole('button'),
    ).toHaveLength(4);

    selectDemo('Space');

    expect(
      showcase().getByRole('heading', {
        name: 'Explore the solar system',
      }),
    ).toBeVisible();

    selectDemo('Molecules');

    expect(
      showcase().getByRole('heading', {
        name: 'Inside a water molecule',
      }),
    ).toBeVisible();

    selectDemo('Next demo');

    expect(
      showcase().getByRole('heading', {
        name: 'Explore a cube',
      }),
    ).toBeVisible();
  });

  it('links the solar system laboratory to the exploration studio', () => {
    mount();

    const labs = laboratories();

    const solar = labs.getByRole('heading', {
      name: 'Solar system',
    }).closest('article');

    expect(solar).not.toBeNull();

    expect(
      within(solar!).getByRole('link', {
        name: 'Explore 3D studio',
      }),
    ).toHaveAttribute(
      'href',
      '#exploration-studio',
    );

    expect(
      document.getElementById(
        'exploration-studio',
      ),
    ).toBeInTheDocument();
  });

  it('supports incorrect practice answers and retry', async () => {
    mount();

    const ai = companion();

    fireEvent.click(
      within(
        ai.getByRole('group', {
          name: 'Learning mode',
        }),
      ).getByRole('button', {
        name: 'Practice',
      }),
    );

    fireEvent.click(
      await ai.findByRole('button', {
        name: /1\/4/,
      }),
    );

    expect(
      ai.getByText('Try again.'),
    ).toBeVisible();

    fireEvent.click(
      ai.getByRole('button', {
        name: /3\/4/,
      }),
    );

    await waitFor(() => {
      expect(
        ai.getByText('Well done!'),
      ).toBeVisible();

      expect(
        ai.queryByText('Try again.'),
      ).not.toBeInTheDocument();
    });
  });
});
