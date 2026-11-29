import React from 'react';
import { clsx } from 'clsx';

interface PanelProps extends React.HTMLAttributes<HTMLDivElement> {
  accent?: 'none' | 'yellow' | 'orange' | 'fail' | 'pass';
  padding?: 'none' | 'sm' | 'md' | 'lg';
}

export const Panel: React.FC<PanelProps> = ({
  accent = 'none',
  padding = 'md',
  className,
  children,
  ...props
}) => {
  const borders = {
    none: 'border-[#2D2D2D]',
    yellow: 'border-[#FFD600]',
    orange: 'border-[#FF6B35]',
    fail: 'border-[#EF4444]',
    pass: 'border-[#22C55E]',
  };
  const pads = {
    none: '',
    sm: 'p-3',
    md: 'p-5',
    lg: 'p-6',
  };

  return (
    <div
      className={clsx('bg-[#111111] border-2', borders[accent], pads[padding], className)}
      {...props}
    >
      {children}
    </div>
  );
};
