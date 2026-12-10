import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  marketing?: boolean;
}

const variants: Record<ButtonVariant, string> = {
  primary: 'vv-button',
  secondary: 'vv-button-secondary',
  ghost: 'vv-button-ghost',
};

export function Button({
  variant = 'primary',
  marketing = false,
  className = '',
  type = 'button',
  ...props
}: Readonly<ButtonProps>) {
  const classes = [
    variants[variant],
    marketing ? 'vv-marketing-action' : '',
    className,
  ].filter(Boolean).join(' ');

  return <button {...props} type={type} className={classes} />;
}
