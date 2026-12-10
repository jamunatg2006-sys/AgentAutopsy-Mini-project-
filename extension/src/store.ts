import * as fs from 'fs';
import * as path from 'path';

export type AutopsyEventType = 'file_edit' | 'command' | 'test_result' | 'agent_message';

export interface AutopsyEvent {
  event_id: string;
  sequence: number;
  type: AutopsyEventType;
  target?: string;
  command?: string;
  exitCode?: number | null;
  output?: string;
  message?: string;
  snapshot?: string;
  timestamp: string;
}

export interface SessionData {
  session_id: string;
  workspace: string;
  started_at: string;
  baseline_snapshot?: string;
  events: AutopsyEvent[];
}

/** Mask API keys, bearer tokens, and passwords before writing anything to disk. */
export function redactSecrets(text: string): string {
  return text
    .replace(/sk-[A-Za-z0-9_-]{10,}/g, 'sk-***REDACTED***')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***REDACTED***')
    .replace(/((?:api_key|password|secret|token)["'\s:=]+)([^\s"',}]+)/gi, '$1***REDACTED***');
}

export class EventStore {
  private readonly sessionPath: string;
  private data: SessionData;

  constructor(private readonly root: string) {
    const autopsyDir = path.join(root, '.autopsy');
    fs.mkdirSync(autopsyDir, { recursive: true });
    this.sessionPath = path.join(autopsyDir, 'session.json');
    this.data = this.loadOrInit();
  }

  private loadOrInit(): SessionData {
    if (fs.existsSync(this.sessionPath)) {
      try {
        return JSON.parse(fs.readFileSync(this.sessionPath, 'utf8')) as SessionData;
      } catch {
        // Fall through to fresh session
      }
    }
    return {
      session_id: `sess_${Date.now()}`,
      workspace: this.root,
      started_at: new Date().toISOString(),
      events: [],
    };
  }

  private persist(): void {
    fs.writeFileSync(this.sessionPath, JSON.stringify(this.data, null, 2), 'utf8');
  }

  reset(baselineSnapshot?: string): void {
    this.data = {
      session_id: `sess_${Date.now()}`,
      workspace: this.root,
      started_at: new Date().toISOString(),
      baseline_snapshot: baselineSnapshot,
      events: [],
    };
    this.persist();
  }

  setBaselineSnapshot(sha: string): void {
    if (!this.data.baseline_snapshot) {
      this.data.baseline_snapshot = sha;
      this.persist();
    }
  }

  add(event: Omit<AutopsyEvent, 'event_id' | 'sequence' | 'timestamp'>): AutopsyEvent {
    const seq = this.data.events.length + 1;
    const cleanEvent: AutopsyEvent = {
      event_id: `evt_${String(seq).padStart(3, '0')}`,
      sequence: seq,
      type: event.type,
      target: event.target,
      command: event.command ? redactSecrets(event.command) : undefined,
      exitCode: event.exitCode,
      output: event.output ? redactSecrets(event.output).slice(-4000) : undefined,
      message: event.message ? redactSecrets(event.message) : undefined,
      snapshot: event.snapshot,
      timestamp: new Date().toISOString(),
    };
    this.data.events.push(cleanEvent);
    this.persist();
    return cleanEvent;
  }

  getSession(): SessionData {
    return this.data;
  }

  getEvents(): AutopsyEvent[] {
    return this.data.events;
  }

  /** Import a recorded session JSON (either { events, final_message } or array) into the store. */
  importFromJson(raw: unknown): number {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
    const rawList = Array.isArray(raw)
      ? raw
      : Array.isArray(obj.events)
      ? obj.events
      : [];

    this.reset(this.data.baseline_snapshot);
    for (const item of rawList) {
      if (!item || typeof item !== 'object') {
        continue;
      }
      const rec = item as Record<string, unknown>;
      const rawType = String(rec.type || rec.event_type || '').toLowerCase();
      const type = (['file_edit', 'command', 'test_result', 'agent_message'].includes(rawType)
        ? rawType
        : rec.status === 'failure' || rec.status === 'failed'
        ? 'test_result'
        : 'command') as AutopsyEventType;
      const rawExit = rec.exitCode ?? rec.exit_code;
      const exitCode =
        typeof rawExit === 'number'
          ? rawExit
          : rec.status === 'failure' || rec.status === 'failed'
          ? 1
          : undefined;
      this.add({
        type,
        target: rec.target ? String(rec.target) : rec.file ? String(rec.file) : undefined,
        command: rec.command ? String(rec.command) : rec.component ? String(rec.component) : undefined,
        exitCode,
        output: typeof rec.output === 'string' ? rec.output : rec.output ? JSON.stringify(rec.output) : undefined,
        message: rec.message ? String(rec.message) : rec.text ? String(rec.text) : undefined,
        snapshot: rec.snapshot ? String(rec.snapshot) : undefined,
      });
    }

    if (typeof obj.final_message === 'string' && obj.final_message.trim()) {
      this.add({ type: 'agent_message', message: obj.final_message });
    }
    return this.data.events.length;
  }
}
