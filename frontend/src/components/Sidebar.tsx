import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ListChecks,
  Clock,
  GitBranch,
  SearchCheck,
  FlaskConical,
  ShieldCheck,
  FileText,
  BarChart3,
  X,
} from 'lucide-react';
import { clsx } from 'clsx';

interface SidebarProps {
  isOpen?: boolean;
  onClose?: () => void;
}

const NAV_ITEMS = [
  { to: '/app', label: 'Overview', code: '01', icon: LayoutDashboard, end: true },
  { to: '/app/runs', label: 'Runs', code: '02', icon: ListChecks },
  { to: '/app/timeline', label: 'Timeline', code: '03', icon: Clock },
  { to: '/app/graph', label: 'Dep Graph', code: '04', icon: GitBranch },
  { to: '/app/autopsy', label: 'Autopsy', code: '05', icon: SearchCheck },
  { to: '/app/replay', label: 'Replay Lab', code: '06', icon: FlaskConical },
  { to: '/app/regression', label: 'Validation', code: '07', icon: ShieldCheck },
  { to: '/app/reports', label: 'Reports', code: '08', icon: FileText },
  { to: '/app/benchmark', label: 'Benchmark', code: '09', icon: BarChart3 },
];

export const Sidebar: React.FC<SidebarProps> = ({ isOpen = false, onClose }) => {
  const navContent = (
    <div className="flex flex-col h-full bg-[#0D0D0D] border-r-2 border-[#2D2D2D] w-60">
      <div className="p-4 border-b-2 border-[#2D2D2D] flex items-center justify-between">
        <span className="font-mono text-[10px] uppercase tracking-[2px] text-[#888888]">
          [WORKBENCH] // NAV
        </span>
        {onClose && (
          <button
            onClick={onClose}
            aria-label="Close sidebar"
            className="md:hidden text-[#888888] hover:text-[#FFD600]"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 p-2 space-y-1 overflow-y-auto" aria-label="Workbench navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={onClose}
              className={({ isActive }) =>
                clsx(
                  'flex items-center justify-between px-3 py-2.5 border-2 font-mono text-xs uppercase tracking-[1px] transition-colors',
                  isActive
                    ? 'bg-[#FFD600] text-[#0A0A0A] border-[#FFD600] font-bold'
                    : 'bg-[#111111] text-[#888888] border-[#1D1D1D] hover:border-[#2D2D2D] hover:text-[#F5F5F0]'
                )
              }
            >
              <span className="flex items-center gap-2.5">
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </span>
              <span className="text-[10px] opacity-70">{item.code}</span>
            </NavLink>
          );
        })}
      </nav>

      <div className="p-3 border-t-2 border-[#2D2D2D] bg-[#0A0A0A] font-mono text-[10px] text-[#555555] uppercase tracking-[1px]">
        SANDBOX ISOLATED // MOCK TOOLS
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block shrink-0">{navContent}</aside>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="fixed inset-0 bg-black/75" onClick={onClose} />
          <div className="relative z-10 h-full">{navContent}</div>
        </div>
      )}
    </>
  );
};
