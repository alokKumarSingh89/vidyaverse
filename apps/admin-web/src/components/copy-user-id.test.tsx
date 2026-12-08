import { afterEach, describe, expect, it, vi } from 'vitest';

import { fireEvent, render, screen, waitFor } from '@testing-library/react';

import { CopyUserId } from './copy-user-id';

const userId = '123e4567-e89b-42d3-a456-426614174000';

const originalClipboard = Object.getOwnPropertyDescriptor(navigator, 'clipboard');

function mockClipboard(writeText: ReturnType<typeof vi.fn>) {
  Object.defineProperty(navigator, 'clipboard', {
    configurable: true,
    value: { writeText },
  });
}

afterEach(() => {
  if (originalClipboard) {
    Object.defineProperty(navigator, 'clipboard', originalClipboard);
  } else {
    Reflect.deleteProperty(navigator, 'clipboard');
  }

  vi.restoreAllMocks();
});

describe('CopyUserId', () => {
  it('renders the complete user identifier', () => {
    render(<CopyUserId userId={userId} />);

    expect(screen.getByText(userId)).toBeInTheDocument();
  });

  it('copies the user identifier', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);

    mockClipboard(writeText);

    render(<CopyUserId userId={userId} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Copy user ID',
      }),
    );

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(userId);

      expect(screen.getByRole('status')).toHaveTextContent('User ID copied');
    });
  });

  it('handles clipboard access failures', async () => {
    mockClipboard(vi.fn().mockRejectedValue(new Error('Clipboard unavailable')));

    render(<CopyUserId userId={userId} />);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Copy user ID',
      }),
    );

    await waitFor(() => {
      expect(screen.getByRole('status')).toHaveTextContent(
        'Unable to copy. Select the user ID manually.',
      );
    });
  });
});
