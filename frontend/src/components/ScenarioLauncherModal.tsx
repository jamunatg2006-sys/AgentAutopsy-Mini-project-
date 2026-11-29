import React, { useEffect, useState } from 'react';
import { Play } from 'lucide-react';
import { Modal, Badge, Button, Skeleton } from './ui';
import { fetchScenarios } from '../services/runService';
import { ScenarioDefinition } from '../types/scenario';

interface ScenarioLauncherModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLaunch: (scenarioId: string) => Promise<void> | void;
}

export const ScenarioLauncherModal: React.FC<ScenarioLauncherModalProps> = ({
  isOpen,
  onClose,
  onLaunch,
}) => {
  const [scenarios, setScenarios] = useState<ScenarioDefinition[]>([]);
  const [loading, setLoading] = useState(false);
  const [launchingId, setLaunchingId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    fetchScenarios()
      .then(setScenarios)
      .finally(() => setLoading(false));
  }, [isOpen]);

  const handleRun = async (id: string) => {
    setLaunchingId(id);
    try {
      await onLaunch(id);
      onClose();
    } finally {
      setLaunchingId(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Launch Benchmark Scenario"
      subtitle="Run deterministic LangGraph agent on 5 fault injections (F01–F05) or 5 passing controls (P01–P05)"
      maxWidth="max-w-3xl"
    >
      {loading ? (
        <Skeleton rows={4} className="h-14 w-full" />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {scenarios.map((s) => {
            const isFault = s.expected_verdict === 'FAIL';
            return (
              <div
                key={s.scenario_id}
                className="bg-[#0D0D0D] border-2 border-[#2D2D2D] p-3.5 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs font-bold text-[#FFD600]">
                      [{s.scenario_id}]
                    </span>
                    <Badge variant={isFault ? 'fail' : 'pass'}>
                      {s.expected_verdict}
                    </Badge>
                  </div>
                  <div className="font-display font-bold text-sm text-[#F5F5F0] mb-1">
                    {s.name}
                  </div>
                  <p className="text-xs text-[#888888] line-clamp-2">{s.description}</p>
                </div>

                <Button
                  size="sm"
                  variant={isFault ? 'primary' : 'secondary'}
                  disabled={launchingId !== null}
                  onClick={() => handleRun(s.scenario_id)}
                >
                  <Play className="w-3 h-3" />
                  {launchingId === s.scenario_id ? 'Running...' : `Execute ${s.scenario_id}`}
                </Button>
              </div>
            );
          })}
        </div>
      )}
    </Modal>
  );
};
