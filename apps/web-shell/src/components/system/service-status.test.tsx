import { fireEvent, render, screen, within } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServiceStatus } from './service-status';

const operationalResponse = {
  service: 'identity',

  status: 'operational',

  checkedAt: '2026-11-30T01:00:00.000Z',

  components: {
    application: {
      status: 'operational',
      latencyMs: 10,
    },

    database: {
      status: 'operational',
      latencyMs: 3,
    },
  },
};

const degradedResponse = {
  ...operationalResponse,

  status: 'degraded',

  components: {
    application: {
      status: 'operational',
      latencyMs: 10,
    },

    database: {
      status: 'unavailable',
      latencyMs: 2000,
    },
  },
};

const unavailableResponse = {
  ...operationalResponse,

  status: 'unavailable',

  components: {
    application: {
      status: 'unavailable',
      latencyMs: null,
    },

    database: {
      status: 'unknown',
      latencyMs: null,
    },
  },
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

  it('displays healthy application and database', async () => {
    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(createResponse(operationalResponse)),
    );

    render(<ServiceStatus />);

    const application = within(
      screen.getByRole('region', {
        name: 'Identity Service status',
      }),
    );

    const database = within(
      screen.getByRole('region', {
        name: 'PostgreSQL status',
      }),
    );

    expect(await application.findByText('Connected')).toBeInTheDocument();

    expect(await database.findByText('Connected')).toBeInTheDocument();

    expect(database.getByText('3 ms')).toBeInTheDocument();
  });

  it('reports database failure independently', async () => {
    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(createResponse(degradedResponse, 503)),
    );

    render(<ServiceStatus />);

    const application = within(
      screen.getByRole('region', {
        name: 'Identity Service status',
      }),
    );

    const database = within(
      screen.getByRole('region', {
        name: 'PostgreSQL status',
      }),
    );

    expect(await application.findByText('Connected')).toBeInTheDocument();

    expect(await database.findByText('Connection failed')).toBeInTheDocument();
  });

  it('reports unknown database status when Identity is unavailable', async () => {
    vi.stubGlobal(
      'fetch',

      vi.fn().mockResolvedValue(createResponse(unavailableResponse, 503)),
    );

    render(<ServiceStatus />);

    const database = within(
      screen.getByRole('region', {
        name: 'PostgreSQL status',
      }),
    );

    expect(await database.findByText('Not determined')).toBeInTheDocument();
  });

  it('handles a failed BFF request', async () => {
    vi.stubGlobal(
      'fetch',

      vi.fn().mockRejectedValue(new Error('Network failure')),
    );

    render(<ServiceStatus />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Unable to contact the diagnostic endpoint',
    );
  });

  it('recovers after refreshing', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(createResponse(degradedResponse, 503))
      .mockResolvedValueOnce(createResponse(operationalResponse));

    vi.stubGlobal('fetch', fetchMock);

    render(<ServiceStatus />);

    const database = within(
      screen.getByRole('region', {
        name: 'PostgreSQL status',
      }),
    );

    expect(await database.findByText('Connection failed')).toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Refresh status',
      }),
    );

    expect(await database.findByText('Connected')).toBeInTheDocument();

    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
