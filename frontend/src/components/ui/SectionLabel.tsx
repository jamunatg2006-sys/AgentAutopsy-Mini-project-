import React from 'react';
import { clsx } from 'clsx';

interface SectionLabelProps {
  index: string;
  label: string;
  className?: string;
}

export const SectionLabel: React.FC<SectionLabelProps> = ({ index, label, className }) => (
  <div
    className={clsx(
      'font-mono text-[11px] font-semibold uppercase tracking-[2px] text-[#FFD600]',
      className
    )}
  >
    [{index}] // {label}
  </div>
);
