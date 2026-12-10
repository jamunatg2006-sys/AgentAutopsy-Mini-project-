import React, { useCallback, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, useNavigate } from 'react-router-dom';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { ScenarioLauncherModal } from './components/ScenarioLauncherModal';
import { TraceUploadModal } from './components/TraceUploadModal';
import { ToastProvider, useToast } from './components/ui';
import { LandingPage } from './pages/LandingPage';
import { CommandCenterPage } from './pages/CommandCenterPage';
import { RunsExplorerPage } from './pages/RunsExplorerPage';
import { BlackBoxTimeline } from './features/timeline/BlackBoxTimeline';
import { ForensicFlowGraph } from './features/graph/ForensicFlowGraph';
import { AutopsyWorkspace } from './features/autopsy/AutopsyWorkspace';
import { ReplayLabDiff } from './features/replay/ReplayLabDiff';
import { RegressionMatrix } from './features/regression/RegressionMatrix';
import { ForensicReportPage } from './pages/ForensicReportPage';
import { BenchmarkPage } from './pages/BenchmarkPage';

import {
  fetchRuns,
  fetchRunTrace,
  launchScenarioRun,
} from './services/runService';
import { fetchDiagnosis, runAutopsy } from './services/autopsyService';
import { AgentRun } from './types/run';
import { TraceEvent } from './types/event';
import { AutopsyDiagnosis, DiagnosisCandidate } from './types/diagnosis';
import { InterventionSpec } from './types/experiment';

function WorkbenchShell() {
  const navigate = useNavigate();
  const { pushToast } = useToast();

  const [runs, setRuns] = useState<AgentRun[]>([]);
  const [runsLoading, setRunsLoading] = useState(true);
  const [runsError, setRunsError] = useState<string | null>(null);

  const [activeRunId, setActiveRunId] = useState<string>('');
  const [activeEvents, setActiveEvents] = useState<TraceEvent[]>([]);
  const [eventsLoading, setEventsLoading] = useState(false);

  const [activeDiagnosis, setActiveDiagnosis] = useState<AutopsyDiagnosis | null>(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const [diagError, setDiagError] = useState<string | null>(null);

  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [pendingIntervention, setPendingIntervention] = useState<InterventionSpec | null>(null);

  const [isScenarioModalOpen, setIsScenarioModalOpen] = useState(false);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  const loadRuns = useCallback(async () => {
    setRunsLoading(true);
    setRunsError(null);
    try {
      const list = await fetchRuns();
      setRuns(list);
      if (list.length > 0 && !activeRunId) {
        setActiveRunId(list[0].run_id);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to fetch runs';
      setRunsError(msg);
      pushToast(msg, 'error');
    } finally {
      setRunsLoading(false);
    }
  }, [activeRunId, pushToast]);

  useEffect(() => {
    loadRuns();
  }, []);

  useEffect(() => {
    if (!activeRunId) return;
    setEventsLoading(true);
    fetchRunTrace(activeRunId)
      .then((evts) => {
        setActiveEvents(evts);
        setSelectedEventId(evts[0]?.event_id || null);
      })
      .catch((err) => {
        pushToast(err instanceof Error ? err.message : 'Failed to load trace', 'error');
        setActiveEvents([]);
      })
      .finally(() => setEventsLoading(false));

    setDiagError(null);
    fetchDiagnosis(activeRunId)
      .then(setActiveDiagnosis)
      .catch(() => setActiveDiagnosis(null));
  }, [activeRunId, pushToast]);

  const activeRun = runs.find((r) => r.run_id === activeRunId) || runs[0] || null;

  const handleLaunchScenario = async (scenarioId: string) => {
    try {
      const newRun = await launchScenarioRun(scenarioId);
      setRuns((prev) => [newRun, ...prev]);
      setActiveRunId(newRun.run_id);
      pushToast(`Executed scenario ${scenarioId} (${newRun.run_id})`, 'success');
      navigate('/app/timeline');
    } catch (err) {
      pushToast(err instanceof Error ? err.message : 'Scenario launch failed', 'error');
    }
  };

  const handleTraceImported = (importedRun: AgentRun) => {
    setRuns((prev) => [importedRun, ...prev]);
    setActiveRunId(importedRun.run_id);
    pushToast(`Imported trace ${importedRun.run_id}`, 'success');
    navigate('/app/timeline');
  };

  const handleRunAutopsy = async () => {
    if (!activeRun) return;
    setDiagLoading(true);
    setDiagError(null);
    try {
      const diag = await runAutopsy(activeRun.run_id);
      setActiveDiagnosis(diag);
      pushToast(`Autopsy (${activeRun.run_id}): ${diag.verdict}`, diag.verdict === 'PASS' ? 'success' : 'info');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Autopsy failed';
      setDiagError(msg);
      pushToast(msg, 'error');
    } finally {
      setDiagLoading(false);
    }
  };

  const handleTestEventIntervention = (event: TraceEvent) => {
    setPendingIntervention({
      type: 'replace_output',
      target_event_id: event.event_id,
      replacement_payload: {
        eligible: false,
        source: 'official_policy_2026',
        reason: `Counterfactual override on ${event.component}`,
      },
    });
    navigate('/app/replay');
  };

  const handleTestCandidateIntervention = (cand: DiagnosisCandidate) => {
    if (cand.recommended_intervention) {
      setPendingIntervention(cand.recommended_intervention);
    } else {
      setPendingIntervention({
        type: 'replace_output',
        target_event_id: cand.candidate_step_id,
        replacement_payload: { eligible: false, source: 'official_policy_2026' },
      });
    }
    navigate('/app/replay');
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#0A0A0A] text-[#F5F5F0]">
      <Header
        activeRunId={activeRun?.run_id || ''}
        onLaunchScenarioClick={() => setIsScenarioModalOpen(true)}
        onUploadTraceClick={() => setIsUploadModalOpen(true)}
        onToggleSidebar={() => setIsSidebarOpen((o) => !o)}
      />

      <div className="flex flex-1 overflow-hidden">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />

        <main className="flex-1 overflow-hidden bg-[#0A0A0A] relative">
          <Routes>
            <Route
              index
              element={
                <CommandCenterPage
                  runs={runs}
                  loading={runsLoading}
                  error={runsError}
                  onRetry={loadRuns}
                  onSelectRun={(id) => {
                    setActiveRunId(id);
                    navigate('/app/timeline');
                  }}
                  onLaunchScenarioClick={() => setIsScenarioModalOpen(true)}
                  onUploadTraceClick={() => setIsUploadModalOpen(true)}
                />
              }
            />
            <Route
              path="runs"
              element={
                <RunsExplorerPage
                  runs={runs}
                  loading={runsLoading}
                  error={runsError}
                  onRetry={loadRuns}
                  onSelectRun={(id) => {
                    setActiveRunId(id);
                    navigate('/app/timeline');
                  }}
                  onLaunchScenarioClick={() => setIsScenarioModalOpen(true)}
                />
              }
            />
            <Route
              path="timeline"
              element={
                <BlackBoxTimeline
                  events={activeEvents}
                  loading={eventsLoading}
                  selectedEventId={selectedEventId}
                  onSelectEvent={setSelectedEventId}
                  onFocusNodeInGraph={() => navigate('/app/graph')}
                  onTestIntervention={handleTestEventIntervention}
                />
              }
            />
            <Route
              path="graph"
              element={
                <ForensicFlowGraph
                  events={activeEvents}
                  decisiveEventId={activeDiagnosis?.candidate_step_id}
                  onTestIntervention={handleTestEventIntervention}
                />
              }
            />
            <Route
              path="autopsy"
              element={
                <AutopsyWorkspace
                  run={activeRun}
                  diagnosis={activeDiagnosis}
                  loading={diagLoading}
                  error={diagError}
                  onRunAutopsy={handleRunAutopsy}
                  onSelectEventForEvidence={(eid) => {
                    setSelectedEventId(eid);
                    navigate('/app/timeline');
                  }}
                  onTestIntervention={handleTestCandidateIntervention}
                  onRunRenamed={(updated) => {
                    setRuns((prev) => prev.map((r) => (r.run_id === updated.run_id ? updated : r)));
                  }}
                />
              }
            />
            <Route
              path="replay"
              element={
                <ReplayLabDiff
                  runId={activeRun?.run_id || ''}
                  diagnosisId={activeDiagnosis?.diagnosis_id}
                  baselineEvents={activeEvents}
                  initialIntervention={pendingIntervention}
                  onExperimentComplete={(exp) => {
                    loadRuns();
                    pushToast(
                      `Replay ${exp.replay_verdict}: ${exp.baseline_verdict} -> ${exp.replay_verdict}`,
                      exp.replay_verdict === 'PASS' ? 'success' : 'error'
                    );
                  }}
                  onAcceptReplayRun={(replayRunId) => {
                    setPendingIntervention(null);
                    setActiveRunId(replayRunId);
                    pushToast(`Active run switched to ${replayRunId}`, 'success');
                  }}
                  onError={(msg) => pushToast(msg, 'error')}
                />
              }
            />
            <Route
              path="regression"
              element={<RegressionMatrix onError={(msg) => pushToast(msg, 'error')} />}
            />
            <Route
              path="reports"
              element={
                <ForensicReportPage
                  run={activeRun}
                  onError={(msg) => pushToast(msg, 'error')}
                />
              }
            />
            <Route path="benchmark" element={<BenchmarkPage />} />
          </Routes>
        </main>
      </div>

      <ScenarioLauncherModal
        isOpen={isScenarioModalOpen}
        onClose={() => setIsScenarioModalOpen(false)}
        onLaunch={handleLaunchScenario}
      />

      <TraceUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onTraceImported={handleTraceImported}
      />
    </div>
  );
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app/*" element={<WorkbenchShell />} />
        </Routes>
      </BrowserRouter>
    </ToastProvider>
  );
}
