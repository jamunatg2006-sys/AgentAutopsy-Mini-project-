import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, Play, Upload } from 'lucide-react';
import { Badge, Button } from './ui';
import { fetchHealth, HealthStatus } from '../services/api';

interface HeaderProps {
  activeRunId: string;
  onLaunchScenarioClick: () => void;
  onUploadTraceClick: () => void;
  onToggleSidebar?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeRunId,
  onLaunchScenarioClick,
  onUploadTraceClick,
  onToggleSidebar,
}) => {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const checkHealth = () => {
    fetchHealth()
      .then((h) => {
        setHealth(h);
        setHealthError(false);
      })
      .catch(() => setHealthError(true));
  };

  useEffect(() => {
    checkHealth();
  }, []);

  return (
    <header className="h-14 shrink-0 bg-[#0D0D0D] border-b-2 border-[#2D2D2D] px-3 sm:px-5 flex items-center justify-between gap-2">
      <div className="flex items-center gap-3 min-w-0">
        {onToggleSidebar && (
          <button
            onClick={onToggleSidebar}
            aria-label="Toggle navigation sidebar"
            className="md:hidden p-1.5 border-2 border-[#2D2D2D] text-[#F5F5F0] hover:border-[#FFD600]"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}
        <Link to="/" className="flex items-center gap-2.5 shrink-0">
          <span className="w-3 h-3 bg-[#FFD600]" aria-hidden="true" />
          <span className="font-display font-bold text-sm sm:text-base uppercase tracking-tight">
            AGENT AUTOPSY
          </span>
        </Link>

        <div className="hidden sm:flex items-center gap-2 pl-3 border-l-2 border-[#2D2D2D]">
          <span className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">
            ACTIVE RUN:
          </span>
          <span className="font-mono text-xs text-[#FFD600] truncate max-w-[180px]">
            {activeRunId || 'NONE'}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={checkHealth}
          title="Refresh backend /health status"
          className="hidden sm:inline-flex items-center"
        >
          {healthError ? (
            <Badge variant="fail">API: OFFLINE</Badge>
          ) : (
            <Badge variant={health?.storage === 'mongodb' ? 'pass' : 'info'}>
              DB: {health?.storage || 'CHECKING'}
            </Badge>
          )}
        </button>

        <Button variant="secondary" size="sm" onClick={onUploadTraceClick}>
          <Upload className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Import</span>
        </Button>

        <Button size="sm" onClick={onLaunchScenarioClick}>
          <Play className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Launch Scenario</span>
          <span className="sm:hidden">Run</span>
        </Button>
      </div>
    </header>
  );
};
