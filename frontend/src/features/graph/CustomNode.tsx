import React from 'react';
import { Handle, Position, NodeProps } from '@xyflow/react';
import { clsx } from 'clsx';

export interface ForensicNodeData extends Record<string, unknown> {
  event_id: string;
  sequence: number;
  component: string;
  event_type: string;
  status: string;
  isDecisive?: boolean;
  isMuted?: boolean;
}

export const CustomNode: React.FC<NodeProps> = ({ data, selected }) => {
  const nodeData = data as ForensicNodeData;
  const isFail = nodeData.status === 'failure' || nodeData.status === 'warning' || nodeData.isDecisive;

  return (
    <div
      className={clsx(
        'w-56 p-3 border-2 transition-colors bg-[#111111]',
        selected
          ? 'border-[#FFD600]'
          : isFail
          ? 'border-[#FF6B35]'
          : nodeData.isMuted
          ? 'border-[#1D1D1D] opacity-60'
          : 'border-[#2D2D2D]'
      )}
    >
      <Handle type="target" position={Position.Top} />
      <div className="flex items-center justify-between font-mono text-[10px] mb-1">
        <span className="text-[#FFD600] font-bold">#{nodeData.sequence} {nodeData.event_id}</span>
        <span
          className={clsx(
            'uppercase px-1.5 py-0.5 border',
            nodeData.status === 'failure'
              ? 'text-[#EF4444] border-[#EF4444]'
              : nodeData.status === 'warning'
              ? 'text-[#FF6B35] border-[#FF6B35]'
              : 'text-[#22C55E] border-[#22C55E]'
          )}
        >
          {nodeData.status}
        </span>
      </div>
      <div className="font-display font-bold text-sm text-[#F5F5F0] truncate">
        {nodeData.component}
      </div>
      <div className="font-mono text-[10px] text-[#888888] uppercase mt-1">
        {nodeData.event_type}
      </div>
      <Handle type="source" position={Position.Bottom} />
    </div>
  );
};
