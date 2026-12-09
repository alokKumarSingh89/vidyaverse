import { useState } from 'react';

import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it } from 'vitest';

import { OtpInput } from './otp-input';

interface HarnessProps {
  readonly initialValue?: string;
  readonly disabled?: boolean;
  readonly invalid?: boolean;
}

function Harness({ initialValue = '', disabled = false, invalid = false }: HarnessProps) {
  const [value, setValue] = useState(initialValue);

  return (
    <>
      <OtpInput value={value} onChange={setValue} disabled={disabled} invalid={invalid} />

      <output data-testid="otp-value">{value}</output>
    </>
  );
}

function getInput() {
  return screen.getByLabelText<HTMLInputElement>('Six-digit verification code');
}

function enterValue(value: string) {
  fireEvent.change(getInput(), {
    target: { value },
  });
}

afterEach(cleanup);

describe('OtpInput', () => {
  it('renders one accessible input and six visual boxes', () => {
    const { container } = render(<Harness />);

    expect(screen.getAllByRole('textbox')).toHaveLength(1);

    expect(container.querySelectorAll('.admin-otp-box')).toHaveLength(6);
  });

  it('supports complete code entry', () => {
    render(<Harness />);

    enterValue('123456');

    expect(getInput().value).toBe('123456');
  });

  it('preserves leading zeroes', () => {
    render(<Harness />);

    enterValue('012345');

    expect(getInput().value).toBe('012345');
  });

  it('rejects non-numeric characters', () => {
    render(<Harness />);

    enterValue('a1b2c3');

    expect(getInput().value).toBe('123');
  });

  it('normalizes formatted verification codes', () => {
    render(<Harness />);

    enterValue('012-345');

    expect(getInput().value).toBe('012345');
  });

  it('limits the verification code to six digits', () => {
    render(<Harness />);

    enterValue('123456789');

    expect(getInput().value).toBe('123456');
  });

  it('supports deletion', () => {
    render(<Harness initialValue="123456" />);

    enterValue('12345');

    expect(getInput().value).toBe('12345');
  });

  it('supports replacement of an existing digit', () => {
    render(<Harness initialValue="123456" />);

    enterValue('129456');

    expect(getInput().value).toBe('129456');
  });

  it('supports clearing the verification code', () => {
    render(<Harness initialValue="123456" />);

    enterValue('');

    expect(getInput().value).toBe('');
  });

  it('supports mobile numeric keyboards', () => {
    render(<Harness />);

    expect(getInput().inputMode).toBe('numeric');
  });

  it('supports browser verification code autofill', () => {
    render(<Harness />);

    expect(getInput().autocomplete).toBe('one-time-code');
  });

  it('disables input during verification', () => {
    render(<Harness disabled />);

    expect(getInput().disabled).toBe(true);
  });

  it('exposes invalid verification state', () => {
    render(<Harness invalid />);

    expect(getInput().getAttribute('aria-invalid')).toBe('true');
  });

  it('displays the correct digits in the visual boxes', () => {
    const { container } = render(<Harness initialValue="012345" />);

    const boxes = Array.from(container.querySelectorAll('.admin-otp-box'));

    expect(boxes.map((box) => box.textContent).join('')).toBe('012345');
  });
});
