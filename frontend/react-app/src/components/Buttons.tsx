import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  leftIcon?: ReactNode;
};

const base =
  'inline-flex items-center justify-center gap-2 rounded-lg px-5 py-2.5 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50';

export function PrimaryButton({ className = '', leftIcon, children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={[
        base,
        'bg-brand text-white shadow-sm hover:bg-brand-dark',
        className,
      ].join(' ')}
    >
      {leftIcon && <span className="inline-flex h-4 w-4 items-center justify-center">{leftIcon}</span>}
      {children}
    </button>
  );
}

export function SecondaryButton({ className = '', leftIcon, children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={[
        base,
        'border border-navy/20 bg-white text-navy shadow-sm hover:border-navy hover:bg-navy hover:text-white',
        className,
      ].join(' ')}
    >
      {leftIcon && <span className="inline-flex h-4 w-4 items-center justify-center">{leftIcon}</span>}
      {children}
    </button>
  );
}
