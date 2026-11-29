import React from 'react';
import { clsx } from 'clsx';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  className?: string;
}

interface TableProps<T> {
  columns: Column<T>[];
  data: T[];
  rowKey: (row: T) => string;
  onRowClick?: (row: T) => void;
  emptyMessage?: string;
}

export function Table<T>({
  columns,
  data,
  rowKey,
  onRowClick,
  emptyMessage = 'No records found.',
}: TableProps<T>) {
  if (data.length === 0) {
    return (
      <div className="bg-[#111111] border-2 border-[#2D2D2D] p-8 text-center font-mono text-xs text-[#888888] uppercase tracking-[1.5px]">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-auto border-2 border-[#2D2D2D] bg-[#111111]">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b-2 border-[#2D2D2D] bg-[#0D0D0D]">
            {columns.map((col) => (
              <th
                key={col.key}
                className={clsx(
                  'px-4 py-3 font-mono text-[10px] font-semibold uppercase tracking-[1.5px] text-[#888888]',
                  col.className
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {data.map((row) => (
            <tr
              key={rowKey(row)}
              onClick={onRowClick ? () => onRowClick(row) : undefined}
              className={clsx(
                'border-b border-[#1D1D1D] last:border-b-0 transition-colors',
                onRowClick && 'cursor-pointer hover:bg-[#1A1A1A]'
              )}
            >
              {columns.map((col) => (
                <td key={col.key} className={clsx('px-4 py-3 text-sm text-[#F5F5F0]', col.className)}>
                  {col.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
