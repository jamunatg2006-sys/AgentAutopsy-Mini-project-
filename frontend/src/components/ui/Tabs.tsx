import React from 'react';
import { clsx } from 'clsx';

export interface TabItem {
  id: string;
  label: string;
  count?: number;
}

interface TabsProps {
  items: TabItem[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ items, activeId, onChange, className }) => (
  <div className={clsx('flex flex-wrap border-b-2 border-[#2D2D2D] gap-0.5', className)} role="tablist">
    {items.map((item) => {
      const active = item.id === activeId;
      return (
        <button
          key={item.id}
          role="tab"
          aria-selected={active}
          onClick={() => onChange(item.id)}
          className={clsx(
            'px-4 py-2.5 font-mono text-xs uppercase tracking-[1.5px] border-2 border-b-0 transition-colors',
            active
              ? 'bg-[#FFD600] text-[#0A0A0A] border-[#FFD600] font-bold'
              : 'bg-[#111111] text-[#888888] border-[#2D2D2D] hover:text-[#F5F5F0]'
          )}
        >
          {item.label}
          {item.count !== undefined && (
            <span className={clsx('ml-2 text-[10px]', active ? 'text-[#0A0A0A]' : 'text-[#555555]')}>
              [{item.count}]
            </span>
          )}
        </button>
      );
    })}
  </div>
);
