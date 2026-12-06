import { fireEvent, render, screen } from '@testing-library/react';

import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ServiceStatus } from './service-status';

import { useSystemHealth } from '@/hooks/use-system-health';

vi.mock('@/hooks/use-system-health', () => ({
  useSystemHealth: vi.fn(),
}));

const refresh = vi.fn(async () => {});
const setAutoRefresh = vi.fn();

const healthyState: ReturnType<typeof useSystemHealth> = {
  data: {
    status: 'operational',
    service: 'identity',
    checkedAt: '2026-12-06T05:00:00.000Z',
    components: {
      application: {
        status: 'operational',
        latencyMs: 4,
      },
      database: {
        status: 'operational',
        latencyMs: 3,
      },
      redis: {
        status: 'operational',
        latencyMs: 1,
      },
    },
  },
  loading: false,
  error: null,
  autoRefresh: true,
  setAutoRefresh,
  refresh,
};

describe('ServiceStatus', () => {
  beforeEach(() => {
    vi.clearAllMocks();

    vi.mocked(useSystemHealth).mockReturnValue(healthyState);
  });

  it('renders all infrastructure components', () => {
    render(<ServiceStatus />);

    expect(screen.getByText('Identity API')).toBeInTheDocument();

    expect(screen.getByText('PostgreSQL')).toBeInTheDocument();

    expect(screen.getByText('Redis')).toBeInTheDocument();
  });

  it('renders the healthy system status', () => {
    render(<ServiceStatus />);

    expect(screen.getByText('All systems operational')).toBeInTheDocument();
  });

  it('renders dependency latency', () => {
    render(<ServiceStatus />);

    expect(screen.getByText('3 ms response time')).toBeInTheDocument();
  });

  it('supports manual refresh', () => {
    render(<ServiceStatus />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Refresh',
      }),
    );

    expect(refresh).toHaveBeenCalledOnce();
  });

  it('supports disabling automatic refresh', () => {
    render(<ServiceStatus />);

    fireEvent.click(screen.getByRole('checkbox'));

    expect(setAutoRefresh).toHaveBeenCalledWith(false);
  });

  it('disables refresh while loading', () => {
    vi.mocked(useSystemHealth).mockReturnValue({
      ...healthyState,
      loading: true,
    });

    render(<ServiceStatus />);

    expect(
      screen.getByRole('button', {
        name: 'Refreshing...',
      }),
    ).toBeDisabled();
  });

  it('reports degraded infrastructure', () => {
    vi.mocked(useSystemHealth).mockReturnValue({
      ...healthyState,
      data: {
        ...healthyState.data!,
        status: 'degraded',
        components: {
          ...healthyState.data!.components,
          redis: {
            status: 'unavailable',
            latencyMs: 1000,
          },
        },
      },
    });

    render(<ServiceStatus />);

    expect(screen.getByText('Infrastructure degraded')).toBeInTheDocument();

    expect(screen.getByText('Unavailable')).toBeInTheDocument();
  });

  it('identifies stale health information', () => {
    vi.mocked(useSystemHealth).mockReturnValue({
      ...healthyState,
      error: 'Unable to refresh system health.',
    });

    render(<ServiceStatus />);

    expect(screen.getByRole('alert')).toHaveTextContent('Displaying last known results.');

    expect(screen.getByText('Current health unconfirmed')).toBeInTheDocument();
  });
});
