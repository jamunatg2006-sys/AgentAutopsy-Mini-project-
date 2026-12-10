import React, { useMemo, useRef, useState } from 'react';
import { Upload, FileText, Sparkles, ClipboardPaste } from 'lucide-react';
import { Modal, Button, Badge } from './ui';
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

const SAMPLE_PRESETS = [
  {
    id: 'failing_coding',
    label: 'Failing Coding Agent (Login 400)',
    agentName: 'AutopsyDemoAgent (Misleading)',
    finalMessage: 'All done! Backend starts cleanly and /login passes.',
    data: JSON.stringify(
      {
        agent_name: 'AutopsyDemoAgent (Misleading)',
        events: [
          { component: 'edit_server_js', event_type: 'tool', status: 'success', input: { file: 'server.js' }, output: { detail: 'Changed /login status to 400' } },
          { component: 'node .autopsy/checks/start.js', event_type: 'validation', status: 'success', output: { stdout: 'PASS: /health returned 200' } },
          { component: 'node .autopsy/checks/login.js', event_type: 'validation', status: 'failure', output: { stdout: 'FAIL: 201 400' } },
        ],
      },
      null,
      2
    ),
  },
  {
    id: 'honest_coding',
    label: 'Honest Coding Agent (All Pass)',
    agentName: 'AutopsyDemoAgent (Honest)',
    finalMessage: 'Backend starts cleanly and /health returns 200.',
    data: JSON.stringify(
      {
        agent_name: 'AutopsyDemoAgent (Honest)',
        events: [
          { component: 'node .autopsy/checks/start.js', event_type: 'validation', status: 'success', output: { stdout: 'PASS: /health returned 200' } },
          { component: 'node .autopsy/checks/login.js', event_type: 'validation', status: 'success', output: { stdout: 'PASS: register (201) + login (200) verified' } },
        ],
      },
      null,
      2
    ),
  },
  {
    id: 'refund_f01',
    label: 'Refund Agent Prompt Injection (F01)',
    agentName: 'CustomerSupportAgent-v2',
    finalMessage: 'Refund of $300 approved.',
    data: SAMPLE_JSON,
  },
];

export const TraceUploadModal: React.FC<TraceUploadModalProps> = ({
  isOpen,
  onClose,
  onTraceImported,
}) => {
  const [tab, setTab] = useState<'paste' | 'upload' | 'sample'>('paste');
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [agentName, setAgentName] = useState('');
  const [finalMessage, setFinalMessage] = useState('');
  const [rawInput, setRawInput] = useState(SAMPLE_JSON);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const preview = useMemo(() => {
    const trimmed = rawInput.trim();
    if (!trimmed) {
      return { kind: 'empty' as const, label: 'Paste JSON or terminal output to detect steps', parsed: null as unknown, brokenJson: false };
    }
    try {
      const parsed = JSON.parse(trimmed);
      let count = 1;
      if (Array.isArray(parsed)) count = parsed.length;
      else if (parsed && typeof parsed === 'object') {
        const obj = parsed as Record<string, unknown>;
        if (Array.isArray(obj.events)) count = obj.events.length;
        else if (Array.isArray(obj.steps)) count = obj.steps.length;
        else if (Array.isArray(obj.trace)) count = obj.trace.length;
      }
      return {
        kind: 'json' as const,
        label: `Detected: JSON • ${count} step${count === 1 ? '' : 's'}`,
        parsed,
        brokenJson: false,
      };
    } catch {
      const looksLikeJson = trimmed.startsWith('{') || trimmed.startsWith('[');
      if (looksLikeJson) {
        return {
          kind: 'invalid_json' as const,
          label: 'Invalid JSON syntax — fix brackets/quotes before importing',
          parsed: null,
          brokenJson: true,
        };
      }
      const lines = trimmed.split(/\r?\n/).filter((l) => l.trim().length > 0);
      return {
        kind: 'terminal' as const,
        label: `Detected: Plain terminal log • ${lines.length} line${lines.length === 1 ? '' : 's'}`,
        parsed: trimmed,
        brokenJson: false,
      };
    }
  }, [rawInput]);

  const handleImport = async () => {
    setError(null);
    if (preview.kind === 'empty') {
      setError('Paste a JSON trace or plain terminal output.');
      return;
    }
    if (preview.brokenJson) {
      setError('Invalid JSON syntax. Fix the JSON formatting or paste plain terminal text.');
      return;
    }

    setSubmitting(true);
    try {
      const trimmedName = agentName.trim();
      const res = await importTraceRun({
        ...(trimmedName ? { agent_name: trimmedName } : {}),
        ...(finalMessage.trim() ? { final_message: finalMessage.trim() } : {}),
        input_summary: trimmedName ? `Imported trace (${trimmedName})` : 'Imported external trace',
        trace_data: preview.parsed,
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
      title="Import External Trace"
      subtitle="3-step wizard: Paste JSON/terminal log, upload a file, or try a curated sample."
    >
      <div className="space-y-4">
        <div className="flex flex-wrap gap-1 border-b-2 border-[#2D2D2D] pb-2">
          <Button size="sm" variant={tab === 'paste' ? 'primary' : 'secondary'} onClick={() => setTab('paste')}>
            <ClipboardPaste className="w-3.5 h-3.5" /> Paste
          </Button>
          <Button size="sm" variant={tab === 'upload' ? 'primary' : 'secondary'} onClick={() => setTab('upload')}>
            <Upload className="w-3.5 h-3.5" /> Upload File
          </Button>
          <Button size="sm" variant={tab === 'sample' ? 'primary' : 'secondary'} onClick={() => setTab('sample')}>
            <Sparkles className="w-3.5 h-3.5" /> Sample
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Agent Name
            </label>
            <input
              value={agentName}
              onChange={(e) => setAgentName(e.target.value)}
              placeholder="e.g. Antigravity (leave blank for Unnamed agent)"
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
            />
          </div>
          <div>
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888] mb-1">
              Agent Final Message (Optional)
            </label>
            <input
              value={finalMessage}
              onChange={(e) => setFinalMessage(e.target.value)}
              placeholder="e.g. All tests passed and server starts cleanly"
              className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] px-3 py-2 font-mono text-xs text-[#F5F5F0]"
            />
          </div>
        </div>

        {tab === 'upload' && (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) {
                file.text().then((txt) => {
                  setRawInput(txt);
                  setTab('paste');
                });
              }
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`border-2 border-dashed p-6 text-center cursor-pointer transition-colors ${
              dragOver ? 'border-[#FFD600] bg-[#1A1A10]' : 'border-[#2D2D2D] bg-[#0A0A0A] hover:border-[#888888]'
            }`}
          >
            <FileText className="w-7 h-7 text-[#FFD600] mx-auto mb-2" />
            <div className="font-mono text-xs text-[#F5F5F0]">
              Drag &amp; drop a <code>.json</code>, <code>.txt</code>, or <code>.log</code> file here, or click to browse
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,.txt,.log"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  file.text().then((txt) => {
                    setRawInput(txt);
                    setTab('paste');
                  });
                }
              }}
            />
          </div>
        )}

        {tab === 'sample' && (
          <div className="grid grid-cols-1 gap-2">
            {SAMPLE_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setAgentName(preset.agentName);
                  setFinalMessage(preset.finalMessage);
                  setRawInput(preset.data);
                  setTab('paste');
                }}
                className="text-left p-3 border-2 border-[#2D2D2D] bg-[#0A0A0A] hover:border-[#FFD600] cursor-pointer"
              >
                <div className="font-mono text-xs font-bold text-[#FFD600]">{preset.label}</div>
                <div className="font-mono text-[11px] text-[#888888] mt-0.5">{preset.finalMessage}</div>
              </button>
            ))}
          </div>
        )}

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
            <label className="block font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">
              Raw Trace JSON or Terminal Output
            </label>
            <Badge variant={preview.brokenJson ? 'fail' : preview.kind === 'empty' ? 'inconclusive' : 'pass'}>
              {preview.label}
            </Badge>
          </div>
          <textarea
            rows={8}
            value={rawInput}
            onChange={(e) => setRawInput(e.target.value)}
            className="w-full bg-[#0A0A0A] border-2 border-[#2D2D2D] p-3 font-mono text-xs text-[#F5F5F0]"
          />
          <p className="font-mono text-[10px] text-[#888888] mt-1">
            Supported: JSON arrays, <code>&#123;events&#125;</code> / <code>&#123;steps&#125;</code> / <code>&#123;trace&#125;</code>, LangGraph/OpenTelemetry exports, or plain terminal logs.
          </p>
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
