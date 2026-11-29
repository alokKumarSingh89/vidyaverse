import { fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServiceStatus } from './service-status';

const operationalResponse = {
  service: 'identity',
  status: 'operational',
  latencyMs: 15,
  checkedAt: '2026-11-28T03:30:00.000Z',
  uptimeSeconds: 120,
};

const unavailableResponse = {
  service: 'identity',
  status: 'unavailable',
  latencyMs: 3000,
  checkedAt: '2026-11-28T03:30:00.000Z',
  reason: 'TIMEOUT',
};

function createResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
    },
  });
}

describe('ServiceStatus', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('displays operational status', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(createResponse(operationalResponse)));

    render(<ServiceStatus />);

    expect(await screen.findByText('Connected')).toBeInTheDocument();

    expect(screen.getByText('15 ms')).toBeInTheDocument();

    expect(screen.getByText('120 seconds')).toBeInTheDocument();
  });

  it('handles an unavailable backend', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(createResponse(unavailableResponse, 503)));

    render(<ServiceStatus />);

    expect(await screen.findByText('TIMEOUT')).toBeInTheDocument();
  });

  it('handles a failed browser request', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network error')));

    render(<ServiceStatus />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to contact the diagnostic endpoint.',
    );
  });

  it('recovers after refreshing service status', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createResponse(unavailableResponse, 503))
      .mockResolvedValueOnce(createResponse(operationalResponse));

    vi.stubGlobal('fetch', fetchMock);

    render(<ServiceStatus />);

    expect(await screen.findByText('TIMEOUT')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Refresh status',
      }),
    );

    expect(await screen.findByText('Connected')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
