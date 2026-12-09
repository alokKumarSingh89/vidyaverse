import { useState } from 'react';

import {
  cleanup,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';

import {
  afterEach,
  describe,
  expect,
  it,
} from 'vitest';

import { OtpInput } from './otp-input';

function Harness({
  initialValue = '',
  disabled = false,
}: {
  initialValue?: string;
  disabled?: boolean;
}) {
  const [value, setValue] = useState(initialValue);

  return (
    <>
      <OtpInput
        value={value}
        onChange={setValue}
        disabled={disabled}
      />

      <output data-testid="otp-value">{value}</output>
    </>
  );
}

function digit(index: number) {
  return screen.getByRole<HTMLInputElement>('textbox', {
    name: 'Digit ' + index + ' of 6',
  });
}

afterEach(cleanup);

describe('OtpInput', () => {
  it('renders six input boxes', () => {
    render(<Harness />);

    expect(screen.getAllByRole('textbox')).toHaveLength(6);
  });

  it('focuses the first digit', () => {
    render(<Harness />);

    expect(document.activeElement).toBe(digit(1));
  });

  it('moves focus after entering a digit', () => {
    render(<Harness />);

    fireEvent.change(digit(1), {
      target: { value: '1' },
    });

    expect(document.activeElement).toBe(digit(2));
  });

  it('preserves leading zeroes', () => {
    render(<Harness />);

    fireEvent.change(digit(1), {
      target: { value: '0' },
    });

    expect(digit(1).value).toBe('0');
    expect(screen.getByTestId('otp-value').textContent).toBe('0');
  });

  it('distributes a pasted OTP across all boxes', () => {
    render(<Harness />);

    fireEvent.paste(digit(1), {
      clipboardData: {
        getData: () => '012345',
      },
    });

    expect(screen.getByTestId('otp-value').textContent).toBe('012345');

    expect(digit(1).value).toBe('0');
    expect(digit(6).value).toBe('5');
  });

  it('rejects non-numeric input', () => {
    render(<Harness />);

    fireEvent.change(digit(1), {
      target: { value: 'a' },
    });

    expect(screen.getByTestId('otp-value').textContent).toBe('');
  });

  it('supports backspace navigation', () => {
    render(<Harness initialValue="12" />);

    fireEvent.keyDown(digit(3), {
      key: 'Backspace',
    });

    expect(document.activeElement).toBe(digit(2));
    expect(screen.getByTestId('otp-value').textContent).toBe('1');
  });

  it('supports arrow navigation', () => {
    render(<Harness />);

    fireEvent.keyDown(digit(1), {
      key: 'ArrowRight',
    });

    expect(document.activeElement).toBe(digit(2));
  });

  it('disables every input during verification', () => {
    render(<Harness disabled />);

    for (let index = 1; index <= 6; index += 1) {
      expect(digit(index).disabled).toBe(true);
    }
  });
});
