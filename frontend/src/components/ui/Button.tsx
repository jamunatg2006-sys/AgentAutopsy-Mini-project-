import React from 'react';
import { clsx } from 'clsx';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
}

export const Button: React.FC<ButtonProps> = ({
  variant = 'primary',
  size = 'md',
  className,
  children,
  ...props
}) => {
  const base =
    'inline-flex items-center justify-center gap-2 font-mono uppercase tracking-[1.5px] font-semibold transition-colors border-2 disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#FFD600] focus-visible:outline-offset-2';

  const variants = {
    primary: 'bg-[#FFD600] text-[#0A0A0A] border-[#FFD600] hover:bg-[#E5C000] hover:border-[#E5C000]',
    secondary: 'bg-[#111111] text-[#F5F5F0] border-[#2D2D2D] hover:border-[#FFD600] hover:text-[#FFD600]',
    danger: 'bg-[#EF4444] text-[#0A0A0A] border-[#EF4444] hover:bg-[#DC2626]',
    ghost: 'bg-transparent text-[#888888] border-transparent hover:text-[#F5F5F0] hover:border-[#2D2D2D]',
  };

  const sizes = {
    sm: 'px-3 py-1.5 text-[11px]',
    md: 'px-4 py-2 text-xs',
    lg: 'px-6 py-3 text-sm',
  };

  return (
    <button className={clsx(base, variants[variant], sizes[size], className)} {...props}>
      {children}
    </button>
  );
};
