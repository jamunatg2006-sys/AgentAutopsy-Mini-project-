import React from 'react';
import { clsx } from 'clsx';

export type BadgeVariant =
  | 'default'
  | 'yellow'
  | 'orange'
  | 'fail'
  | 'pass'
  | 'info'
  | 'observed'
  | 'detected'
  | 'hypothesis'
  | 'replay'
  | 'inconclusive';

interface BadgeProps {
  variant?: BadgeVariant;
  children: React.ReactNode;
  className?: string;
  dot?: boolean;
}

const VARIANT_STYLES: Record<BadgeVariant, { box: string; dot: string }> = {
  default: { box: 'bg-[#1A1A1A] text-[#F5F5F0] border-[#2D2D2D]', dot: 'bg-[#888888]' },
  yellow: { box: 'bg-[#FFD600] text-[#0A0A0A] border-[#FFD600]', dot: 'bg-[#0A0A0A]' },
  orange: { box: 'bg-[#1A1A1A] text-[#FF6B35] border-[#FF6B35]', dot: 'bg-[#FF6B35]' },
  fail: { box: 'bg-[#1A1A1A] text-[#EF4444] border-[#EF4444]', dot: 'bg-[#EF4444]' },
  pass: { box: 'bg-[#1A1A1A] text-[#22C55E] border-[#22C55E]', dot: 'bg-[#22C55E]' },
  info: { box: 'bg-[#1A1A1A] text-[#06B6D4] border-[#06B6D4]', dot: 'bg-[#06B6D4]' },
  observed: { box: 'bg-[#111111] text-[#06B6D4] border-[#06B6D4]', dot: 'bg-[#06B6D4]' },
  detected: { box: 'bg-[#111111] text-[#FF6B35] border-[#FF6B35]', dot: 'bg-[#FF6B35]' },
  hypothesis: { box: 'bg-[#111111] text-[#FFD600] border-[#FFD600]', dot: 'bg-[#FFD600]' },
  replay: { box: 'bg-[#111111] text-[#22C55E] border-[#22C55E]', dot: 'bg-[#22C55E]' },
  inconclusive: { box: 'bg-[#111111] text-[#888888] border-[#555555]', dot: 'bg-[#888888]' },
};

export const Badge: React.FC<BadgeProps> = ({
  variant = 'default',
  children,
  className,
  dot = true,
}) => {
  const style = VARIANT_STYLES[variant];
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-2 px-2.5 py-1 border-2 font-mono text-[10px] font-semibold uppercase tracking-[1.5px] whitespace-nowrap',
        style.box,
        className
      )}
    >
      {dot && <span className={clsx('w-2 h-2 shrink-0', style.dot)} aria-hidden="true" />}
      {children}
    </span>
  );
};
