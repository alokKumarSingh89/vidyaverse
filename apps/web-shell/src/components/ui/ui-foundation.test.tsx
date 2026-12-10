import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { BrandLogo } from '../brand/brand-logo';
import { Button } from './button';
import { Card } from './card';
import { Carousel } from './carousel';
import { FeedbackState } from './feedback-state';
import { SectionHeading } from './section-heading';
import { Tabs } from './tabs';

describe('BrandLogo', () => {
  it('renders the approved tagline', () => {
    render(<BrandLogo />);
    expect(screen.getByText('Discover. Explore. Understand.')).toBeInTheDocument();
  });

  it('supports Hindi', () => {
    render(<BrandLogo locale="hi" />);
    expect(screen.getByText('खोजें। जानें। समझें।')).toHaveAttribute('lang', 'hi');
  });

  it('supports compact branding', () => {
    render(<BrandLogo showTagline={false} />);
    expect(screen.queryByText('Discover. Explore. Understand.')).not.toBeInTheDocument();
  });
});

describe('Button', () => {
  it('uses a safe default button type', () => {
    render(<Button>Explore</Button>);
    expect(screen.getByRole('button')).toHaveAttribute('type', 'button');
  });

  it('supports marketing styles', () => {
    render(<Button marketing>Explore</Button>);
    expect(screen.getByRole('button')).toHaveClass('vv-marketing-action');
  });

  it('does not trigger disabled actions', () => {
    const action = vi.fn();
    render(
      <Button disabled onClick={action}>
        Explore
      </Button>,
    );
    fireEvent.click(screen.getByRole('button'));
    expect(action).not.toHaveBeenCalled();
  });
});

describe('Card and SectionHeading', () => {
  it('renders card content', () => {
    render(<Card>Mathematics</Card>);
    expect(screen.getByText('Mathematics')).toHaveClass('vv-marketing-card');
  });

  it('renders a semantic section heading', () => {
    render(<SectionHeading title="Explore learning" />);
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Explore learning',
      }),
    ).toBeInTheDocument();
  });
});

describe('Carousel', () => {
  it('renders accessible navigation controls', () => {
    render(
      <Carousel
        label="Laboratories"
        items={[
          { id: 'math', content: <p>Mathematics</p> },
          { id: 'science', content: <p>Science</p> },
        ]}
      />,
    );

    expect(screen.getByRole('button', { name: 'Previous items' })).toBeInTheDocument();

    expect(screen.getByRole('button', { name: 'Next items' })).toBeInTheDocument();
  });

  it('renders an empty state', () => {
    render(<Carousel label="Laboratories" items={[]} />);
    expect(screen.getByText('No items available.')).toBeInTheDocument();
  });
});

describe('Tabs', () => {
  const items = [
    { id: 'math', label: 'Mathematics', content: <p>Math content</p> },
    { id: 'english', label: 'English', content: <p>English content</p> },
  ];

  it('selects the first tab initially', () => {
    render(<Tabs label="Subjects" items={items} />);
    expect(screen.getByRole('tab', { name: 'Mathematics' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('changes tabs through clicking', () => {
    render(<Tabs label="Subjects" items={items} />);
    fireEvent.click(screen.getByRole('tab', { name: 'English' }));
    expect(screen.getByText('English content')).toBeVisible();
    expect(screen.getByText('Math content')).not.toBeVisible();
  });

  it('supports keyboard navigation', () => {
    render(<Tabs label="Subjects" items={items} />);
    const first = screen.getByRole('tab', { name: 'Mathematics' });
    fireEvent.keyDown(first, { key: 'ArrowRight' });

    const second = screen.getByRole('tab', { name: 'English' });
    expect(second).toHaveFocus();
    expect(second).toHaveAttribute('aria-selected', 'true');
  });
});

describe('FeedbackState', () => {
  it('announces loading', () => {
    render(<FeedbackState status="loading" title="Loading" />);
    expect(screen.getByRole('status')).toHaveAttribute('aria-busy', 'true');
  });

  it('renders empty content', () => {
    render(<FeedbackState status="empty" title="No subjects" />);
    expect(screen.getByText('No subjects')).toBeInTheDocument();
  });

  it('announces errors and supports retry', () => {
    const retry = vi.fn();

    render(<FeedbackState status="error" title="Unable to load" onRetry={retry} />);

    expect(screen.getByRole('alert')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('announces successful completion', () => {
    render(<FeedbackState status="success" title="Completed" />);
    expect(screen.getByRole('status')).toHaveTextContent('Completed');
  });
});
