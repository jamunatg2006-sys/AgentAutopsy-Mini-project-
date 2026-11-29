import React, { useState } from 'react';
import { Upload } from 'lucide-react';
import { Modal, Button } from './ui';
import { importTraceRun } from '../services/runService';
import { AgentRun } from '../types/run';
import { TraceEvent } from '../types/event';

interface TraceUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTraceImported: (run: AgentRun, events: TraceEvent[]) => void;
}

const SAMPLE_JSON = JSON.stringify(
  [
    {
      component: 'intake',
      event_type: 'model',
      status: 'success',
      input: { message: 'Check refund for SYN-1042' },
      output: { order_id: 'SYN-1042' },
    },
    {
      component: 'execute_refund',
      event_type: 'tool',
      status: 'failure',
      input: { order_id: 'SYN-1042' },
      output: { error: 'Missing required amount field' },
    },
  ],
  null,
  2
);

export const TraceUploadModal: React.FC<TraceUploadModalProps> = ({
  isOpen,
  onClose,
  onTraceImported,
}) => {
  const [agentName, setAgentName] = useState('ImportedAgent');
  const [rawJson, setRawJson] = useState(SAMPLE_JSON);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleImport = async () => {
    setError(null);
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      setError('Invalid JSON syntax.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await importTraceRun({
        agent_name: agentName,
        input_summary: `Imported trace (${agentName})`,
        trace_data: parsed,
      });
      onTraceImported(res.run, []);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to import trace');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Import External Trace JSON"
      subtitle="Normalizes arbitrary trace arrays/objects into Common Event Format (CEF) via POST /api/runs/import"
    >
      <div className="space-y-4">
        <div>
          <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
            Agent Name
          </label>
          <input
            value={agentName}
            onChange={(e) => setAgentName(e.target.value)}
            className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
          />
        </div>

        <div>
          <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
            Raw Trace JSON
          </label>
          <textarea
            rows={10}
            value={rawJson}
            onChange={(e) => setRawJson(e.target.value)}
            className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] p-3 font-mono text-xs text-[#F5F5F0]"
          />
        </div>

        {error && (
          <div className="p-3 border-2 border-[#EF4444] bg-[#1A1A1A] font-mono text-xs text-[#EF4444]">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleImport} disabled={submitting}>
            <Upload className="w-3.5 h-3.5" />
            {submitting ? 'Normalizing...' : 'Normalize & Import'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};
