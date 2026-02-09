import type { ButtonHTMLAttributes, ReactNode } from 'react';

type ButtonVariant = 'primary' | 'secondary' | 'ghost';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  leftIcon?: ReactNode;
};

export function PrimaryButton({ className = '', leftIcon, children, ...rest }: ButtonProps) {
  return (
    <button
      {...rest}
      className={[
        'inline-flex items-center justify-center gap-2 rounded-full bg-brand px-4 py-2 text-sm font-semibold text-white shadow-soft transition hover:bg-brand-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50',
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
        'inline-flex items-center justify-center gap-2 rounded-full border border-navy bg-white px-4 py-2 text-sm font-semibold text-navy shadow-sm transition hover:bg-navy hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface disabled:opacity-50',
        className,
      ].join(' ')}
    >
      {leftIcon && <span className="inline-flex h-4 w-4 items-center justify-center">{leftIcon}</span>}
      {children}
    </button>
  );
}

