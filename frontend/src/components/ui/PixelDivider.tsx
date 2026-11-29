import React from 'react';

export const PixelDivider: React.FC<{ className?: string }> = ({ className = '' }) => (
  <div className={`w-full flex items-center gap-1 py-2 overflow-hidden ${className}`} aria-hidden="true">
    <div className="h-[2px] flex-1 bg-[#2D2D2D]" />
    <div className="w-2 h-2 bg-[#FFD600]" />
    <div className="w-2 h-2 bg-[#FF6B35]" />
    <div className="w-2 h-2 bg-[#2D2D2D]" />
    <div className="h-[2px] flex-1 bg-[#2D2D2D]" />
  </div>
);
