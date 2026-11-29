import React from 'react';
import { clsx } from 'clsx';

interface StatProps {
  label: string;
  value: string | number;
  sublabel?: string;
  accent?: 'default' | 'yellow' | 'orange' | 'fail' | 'pass';
  className?: string;
}

export const Stat: React.FC<StatProps> = ({
  label,
  value,
  sublabel,
  accent = 'default',
  className,
}) => {
  const valueColors = {
    default: 'text-[#F5F5F0]',
    yellow: 'text-[#FFD600]',
    orange: 'text-[#FF6B35]',
    fail: 'text-[#EF4444]',
    pass: 'text-[#22C55E]',
  };

  return (
    <div className={clsx('bg-[#111111] border-2 border-[#2D2D2D] p-5', className)}>
      <div className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-2">
        {label}
      </div>
      <div className={clsx('font-display text-3xl font-bold tracking-tight', valueColors[accent])}>
        {value}
      </div>
      {sublabel && (
        <div className="font-mono text-[11px] text-[#555555] mt-2">{sublabel}</div>
      )}
    </div>
  );
};
