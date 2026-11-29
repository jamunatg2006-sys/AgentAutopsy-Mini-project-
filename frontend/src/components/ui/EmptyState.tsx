import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  variant?: 'empty' | 'error';
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  title,
  description,
  actionLabel,
  onAction,
  variant = 'empty',
}) => (
  <div
    className={`bg-[#111111] border-2 p-8 text-center flex flex-col items-center justify-center gap-3 ${
      variant === 'error' ? 'border-[#EF4444]' : 'border-[#2D2D2D]'
    }`}
  >
    <div className="font-mono text-[10px] uppercase tracking-[2px] text-[#888888]">
      {variant === 'error' ? '[ERROR] // OPERATION FAILED' : '[EMPTY] // NO DATA'}
    </div>
    <h3 className="font-display text-lg font-bold text-[#F5F5F0]">{title}</h3>
    <p className="text-sm text-[#888888] max-w-md">{description}</p>
    {actionLabel && onAction && (
      <Button variant={variant === 'error' ? 'danger' : 'primary'} size="sm" onClick={onAction} className="mt-2">
        {actionLabel}
      </Button>
    )}
  </div>
);
