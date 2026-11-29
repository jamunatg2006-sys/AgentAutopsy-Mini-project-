import React, { useEffect } from 'react';
import { X } from 'lucide-react';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}

export const Modal: React.FC<ModalProps> = ({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-2xl',
}) => {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div className={`w-full ${maxWidth} bg-[#111111] border-2 border-[#FFD600] max-h-[90vh] flex flex-col`}>
        <div className="flex items-start justify-between px-5 py-4 border-b-2 border-[#2D2D2D] bg-[#0D0D0D]">
          <div>
            <h2 className="font-display text-lg font-bold text-[#F5F5F0] uppercase tracking-tight">
              {title}
            </h2>
            {subtitle && (
              <p className="font-mono text-[11px] text-[#888888] mt-1">{subtitle}</p>
            )}
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 border-2 border-[#2D2D2D] text-[#888888] hover:text-[#FFD600] hover:border-[#FFD600] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};
