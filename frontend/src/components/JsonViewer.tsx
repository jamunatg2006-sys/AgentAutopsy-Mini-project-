import React, { useState } from 'react';
import { Copy, Check } from 'lucide-react';

interface JsonViewerProps {
  data: unknown;
  title?: string;
}

export const JsonViewer: React.FC<JsonViewerProps> = ({ data, title }) => {
  const [copied, setCopied] = useState(false);
  const text = JSON.stringify(data ?? {}, null, 2);

  const handleCopy = () => {
    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="border-2 border-[#2D2D2D] bg-[#0A0A0A]">
      {title && (
        <div className="flex items-center justify-between px-3 py-1.5 border-b-2 border-[#2D2D2D] bg-[#111111]">
          <span className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">
            {title}
          </span>
          <button
            onClick={handleCopy}
            className="font-mono text-[10px] text-[#888888] hover:text-[#FFD600] flex items-center gap-1"
          >
            {copied ? <Check className="w-3 h-3 text-[#22C55E]" /> : <Copy className="w-3 h-3" />}
            {copied ? 'COPIED' : 'COPY'}
          </button>
        </div>
      )}
      <pre className="p-3 font-mono text-xs text-[#F5F5F0] overflow-x-auto max-h-64 leading-relaxed">
        {text}
      </pre>
    </div>
  );
};
