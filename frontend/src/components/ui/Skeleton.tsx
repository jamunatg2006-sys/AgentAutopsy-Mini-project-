import React from 'react';
import { clsx } from 'clsx';

interface SkeletonProps {
  className?: string;
  rows?: number;
}

export const Skeleton: React.FC<SkeletonProps> = ({ className = 'h-6 w-full', rows = 1 }) => (
  <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading">
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className={clsx('bg-[#1A1A1A] border border-[#2D2D2D] animate-pulse', className)}
      />
    ))}
  </div>
);
