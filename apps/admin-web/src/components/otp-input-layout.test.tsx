import { cleanup, fireEvent, render, screen } from '@testing-library/react';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { OtpInput } from './otp-input';

afterEach(cleanup);

describe('OTP input layout', () => {
  it('renders exactly one native input', () => {
    render(<OtpInput value="" onChange={vi.fn()} />);

    expect(screen.getAllByRole('textbox')).toHaveLength(1);
  });

  it('positions the native input over the visual boxes', () => {
    render(<OtpInput value="" onChange={vi.fn()} />);

    const input = screen.getByRole('textbox');

    expect(input.classList.contains('absolute')).toBe(true);
    expect(input.classList.contains('inset-0')).toBe(true);
    expect(input.classList.contains('opacity-0')).toBe(true);
  });

  it('renders six visual digit boxes', () => {
    render(<OtpInput value="" onChange={vi.fn()} />);

    const group = screen.getByRole('group', {
      name: 'Verification code',
    });

    expect(group.querySelectorAll('[data-active]')).toHaveLength(6);
  });

  it('displays the OTP digits in their correct order', () => {
    render(<OtpInput value="012345" onChange={vi.fn()} />);

    const group = screen.getByRole('group', {
      name: 'Verification code',
    });

    const boxes = Array.from(group.querySelectorAll('[data-active]'));

    expect(boxes.map((box) => box.textContent)).toEqual(['0', '1', '2', '3', '4', '5']);
  });

  it('marks the next empty box as active', () => {
    render(<OtpInput value="123" onChange={vi.fn()} />);

    const group = screen.getByRole('group', {
      name: 'Verification code',
    });

    const boxes = group.querySelectorAll('[data-active]');

    expect(boxes[3]?.getAttribute('data-active')).toBe('true');
  });

  it('supports numeric keyboard and OTP autofill', () => {
    render(<OtpInput value="" onChange={vi.fn()} />);

    const input = screen.getByRole('textbox');

    expect(input.getAttribute('inputmode')).toBe('numeric');

    expect(input.getAttribute('autocomplete')).toBe('one-time-code');
  });

  it('sanitizes and limits input to six digits', () => {
    const onChange = vi.fn();

    render(<OtpInput value="" onChange={onChange} />);

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '01a234567' },
    });

    expect(onChange).toHaveBeenCalledWith('012345');
  });

  it('does not accept changes while disabled', () => {
    const onChange = vi.fn();

    render(<OtpInput value="" onChange={onChange} disabled />);

    const input = screen.getByRole('textbox') as HTMLInputElement;

    expect(input.disabled).toBe(true);

    fireEvent.change(input, {
      target: { value: '123456' },
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('exposes invalid state to assistive technology', () => {
    render(<OtpInput value="123456" onChange={vi.fn()} invalid />);

    expect(screen.getByRole('textbox').getAttribute('aria-invalid')).toBe('true');
  });
});
