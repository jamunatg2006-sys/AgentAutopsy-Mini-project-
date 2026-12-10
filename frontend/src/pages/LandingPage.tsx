import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ChevronDown,
  ShieldCheck,
  GitBranch,
  Terminal,
  Activity,
  FlaskConical,
  CheckSquare,
} from 'lucide-react';
import {
  Badge,
  Button,
  GlitchText,
  Panel,
  PixelDivider,
  SectionLabel,
} from '../components/ui';
import { fetchOverviewStats, OverviewStats } from '../services/runService';

const STAGES = [
  { id: '01', name: 'TRACE', desc: 'Capture immutable model, tool, state, and validation events in Common Event Format with secret redaction.' },
  { id: '02', name: 'INVESTIGATE', desc: 'Run deterministic invariants, build a NetworkX dependency graph, and anchor LLM hypotheses to real event IDs.' },
  { id: '03', name: 'INTERVENE', desc: 'Modify one suspected input, output, tool result, or step in an isolated mock-only sandbox.' },
  { id: '04', name: 'COMPARE', desc: 'Diff baseline vs replay traces across N repetitions and measure how often the outcome flips.' },
  { id: '05', name: 'VALIDATE', desc: 'Test candidate fixes across failing cases (F01–F05) and passing controls (P01–P05) for rescue & break rates.' },
];

const ENGINES = [
  { num: 'E1', title: 'Execution Capture & CEF Normalizer', desc: 'LangGraph StateGraph instrumentation with MemorySaver checkpointing and schema validation.', icon: Terminal, featured: true },
  { num: 'E2', title: 'Deterministic Outcome Evaluator', desc: 'Explicit Python assertions and invariant rules that detect failures without LLM guesswork.', icon: ShieldCheck, featured: false },
  { num: 'E3', title: 'NetworkX Dependency Graph', desc: 'Directed causal lineage tracing backward from symptoms to rank candidate steps.', icon: GitBranch, featured: false },
  { num: 'E4', title: 'Evidence-Grounded LLM Assistant', desc: 'Gemini / Offline provider wrapper that flags or rejects claims lacking trace event IDs.', icon: Activity, featured: false },
  { num: 'E5', title: 'Sandbox Replay Lab', desc: 'Zero-side-effect counterfactual runner with network isolation and repetition proportions.', icon: FlaskConical, featured: false },
  { num: 'E6', title: 'Fix Validation & Regression', desc: '10-scenario matrix measuring rescue rate and break rate before accepting any fix.', icon: CheckSquare, featured: false },
];

const FAQS = [
  {
    q: 'Does Agent Autopsy guarantee a single root cause for every failure?',
    a: 'No. Multi-step agent failures can involve interacting causes or incomplete traces. When trace evidence is insufficient, Agent Autopsy returns "Inconclusive" rather than fabricating certainty.',
  },
  {
    q: 'Can Replay Lab trigger real refunds, emails, or external API calls?',
    a: 'No. SandboxSafetyGuard enforces MOCK_TOOL_EXECUTION=true and ALLOW_EXTERNAL_NETWORK=false, hard-failing on any non-mock tool or outbound network setting.',
  },
  {
    q: 'Does it work without a Gemini API key?',
    a: 'Yes. Behind the LLMProvider interface, OfflineProvider synthesizes structured, evidence-linked diagnoses deterministically from rules and dependency graphs.',
  },
  {
    q: 'Does graph proximity prove causation?',
    a: 'No. Dependency graphs show lineage and correlation. Counterfactual replay provides experimental evidence on synthetic fixtures, not universal causal proof.',
  },
];

export const LandingPage: React.FC = () => {
  const [stats, setStats] = useState<OverviewStats | null>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    fetchOverviewStats()
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F0]">
      {/* Navbar */}
      <header className="sticky top-0 z-40 bg-[#0A0A0A]/95 border-b-2 border-[#2D2D2D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3">
            <span className="w-3 h-3 bg-[#FFD600]" aria-hidden="true" />
            <span className="font-display font-bold text-lg tracking-tight uppercase">
              AGENT AUTOPSY
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 font-mono text-xs uppercase tracking-[1.5px] text-[#888888]">
            <a href="#how-it-works" className="hover:text-[#FFD600]">Workflow</a>
            <a href="#engines" className="hover:text-[#FFD600]">Engines</a>
            <a href="#comparison" className="hover:text-[#FFD600]">Compare</a>
            <a href="#faq" className="hover:text-[#FFD600]">FAQ</a>
          </nav>

          <Link to="/app">
            <Button size="sm">
              Open Workbench <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
        <div className="flex flex-col gap-6 max-w-4xl">
          <div className="flex flex-wrap items-center gap-3">
            <Badge variant="yellow">FORENSIC DEBUGGER v1.0</Badge>
            <Badge variant="default">LANGGRAPH + NETWORKX + MONGODB</Badge>
          </div>

          <h1
            className="font-display font-bold uppercase tracking-tight text-[#F5F5F0]"
            style={{ fontSize: 'clamp(2.25rem, 5.2vw, 4.25rem)', lineHeight: 1.02 }}
          >
            <GlitchText text="AI AGENTS SAY 'DONE' WHEN THEY AREN'T." />
            <span className="block text-[#FFD600] mt-2">AUTOPSY CHECKS.</span>
          </h1>

          <p className="text-base sm:text-lg text-[#888888] max-w-2xl leading-relaxed">
            Agent Autopsy turns multi-step agent execution traces into evidence-linked investigations,
            lets you test counterfactual interventions in an isolated sandbox, and validates fixes against
            failing and passing suites.
          </p>

          <div className="font-mono text-xs uppercase tracking-[2px] text-[#FF6B35] border-2 border-[#2D2D2D] bg-[#111111] px-4 py-3 w-fit">
            TRACE -&gt; INVESTIGATE -&gt; INTERVENE SAFELY -&gt; COMPARE -&gt; VALIDATE
          </div>

          <div className="flex flex-wrap gap-4 pt-2">
            <Link to="/app">
              <Button size="lg">
                Launch Investigation Workbench <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
            <a href="#how-it-works">
              <Button variant="secondary" size="lg">
                Inspect 5-Stage Loop
              </Button>
            </a>
          </div>
        </div>
      </section>

      {/* Stack Strip */}
      <section className="border-y-2 border-[#2D2D2D] bg-[#0D0D0D]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-wrap items-center justify-between gap-4 font-mono text-xs uppercase tracking-[2px] text-[#888888]">
          <span>LANGGRAPH STATEGRAPH</span>
          <span>FASTAPI + PYDANTIC V2</span>
          <span>NETWORKX LINEAGE</span>
          <span>MONGODB / IN-MEMORY</span>
          <span>GEMINI + OFFLINE FALLBACK</span>
          <span>REACT FLOW DAG</span>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <SectionLabel index="01" label="FIVE-STAGE FORENSIC LOOP" className="mb-3" />
        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase mb-8">
          From Black-Box Trace to Verified Fix
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-5 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
          {STAGES.map((s) => (
            <div key={s.id} className="bg-[#111111] p-5 flex flex-col gap-3">
              <div className="font-mono text-xs text-[#FFD600] font-bold">[{s.id}]</div>
              <h3 className="font-display text-lg font-bold uppercase">{s.name}</h3>
              <p className="text-sm text-[#888888] leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <PixelDivider className="max-w-7xl mx-auto px-4 sm:px-6" />

      {/* Bento: 6 Engines */}
      <section id="engines" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <SectionLabel index="02" label="SIX MODULAR ENGINES" className="mb-3" />
        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase mb-8">
          Hybrid Deterministic + Semantic Architecture
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
          {ENGINES.map((eng) => {
            const Icon = eng.icon;
            return (
              <div
                key={eng.num}
                className={
                  eng.featured
                    ? 'bg-[#FFD600] text-[#0A0A0A] p-6 flex flex-col justify-between gap-4'
                    : 'bg-[#111111] text-[#F5F5F0] p-6 flex flex-col justify-between gap-4'
                }
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`font-mono text-xs font-bold uppercase tracking-[1.5px] ${
                      eng.featured ? 'text-[#0A0A0A]' : 'text-[#FFD600]'
                    }`}
                  >
                    [{eng.num}]
                  </span>
                  <Icon className="w-5 h-5" />
                </div>
                <div>
                  <h3
                    className={`font-display text-xl font-bold mb-2 ${
                      eng.featured ? 'text-[#0A0A0A]' : 'text-[#F5F5F0]'
                    }`}
                  >
                    {eng.title}
                  </h3>
                  <p className={`text-sm leading-relaxed ${eng.featured ? 'text-[#0A0A0A]/80' : 'text-[#888888]'}`}>
                    {eng.desc}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live Stats */}
      <section className="bg-[#0D0D0D] border-y-2 border-[#2D2D2D] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <SectionLabel index="03" label="LIVE WORKSPACE TELEMETRY" className="mb-6" />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-0.5 bg-[#2D2D2D] border-2 border-[#2D2D2D]">
            <div className="bg-[#111111] p-5">
              <div className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">RECORDED RUNS</div>
              <div className="font-display text-3xl font-bold text-[#FFD600] mt-2">
                {stats ? stats.total_runs : '—'}
              </div>
            </div>
            <div className="bg-[#111111] p-5">
              <div className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">DETECTED FAILURES</div>
              <div className="font-display text-3xl font-bold text-[#FF6B35] mt-2">
                {stats ? stats.failed_runs : '—'}
              </div>
            </div>
            <div className="bg-[#111111] p-5">
              <div className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">BENCHMARK CASES</div>
              <div className="font-display text-3xl font-bold text-[#F5F5F0] mt-2">10</div>
            </div>
            <div className="bg-[#111111] p-5">
              <div className="font-mono text-[10px] uppercase tracking-[1.5px] text-[#888888]">FAULT TAXONOMY</div>
              <div className="font-display text-3xl font-bold text-[#F5F5F0] mt-2">5 TYPES</div>
            </div>
          </div>
        </div>
      </section>

      {/* Comparison */}
      <section id="comparison" className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <SectionLabel index="04" label="DEBUGGING COMPARISON" className="mb-3" />
        <h2 className="font-display text-3xl sm:text-4xl font-bold uppercase mb-8">
          Why Not Just Ask a Chatbot?
        </h2>
        <div className="overflow-x-auto border-2 border-[#2D2D2D] bg-[#111111]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b-2 border-[#2D2D2D] bg-[#0D0D0D] font-mono text-xs uppercase tracking-[1.5px]">
                <th className="p-4 text-[#888888]">Capability</th>
                <th className="p-4 text-[#888888]">Manual Log Reading</th>
                <th className="p-4 text-[#888888]">LLM-Only Diagnosis</th>
                <th className="p-4 text-[#FFD600]">Agent Autopsy</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {[
                ['Immutable CEF Trace', 'Raw text logs', 'Partial prompt paste', 'Yes — versioned & redacted'],
                ['Evidence ID Enforcement', 'Manual', 'Prone to hallucination', 'Strict ID validation'],
                ['Causal Lineage Graph', 'None', 'None', 'NetworkX ancestor tracing'],
                ['Counterfactual Replay', 'Risky on prod tools', 'Not supported', 'Isolated mock-only sandbox'],
                ['Regression Validation', 'Ad-hoc', 'None', 'Rescue & break rate matrix'],
              ].map(([cap, manual, llm, aa]) => (
                <tr key={cap} className="border-b border-[#1D1D1D] last:border-b-0">
                  <td className="p-4 font-bold">{cap}</td>
                  <td className="p-4 text-[#888888]">{manual}</td>
                  <td className="p-4 text-[#888888]">{llm}</td>
                  <td className="p-4 text-[#22C55E] font-mono text-xs">{aa}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Research Basis & Honest Limitations */}
      <section className="bg-[#0D0D0D] border-y-2 border-[#2D2D2D] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <Panel>
            <SectionLabel index="05" label="RESEARCH BASIS" className="mb-3" />
            <h3 className="font-display text-xl font-bold uppercase mb-3">Grounded in Published Work</h3>
            <ul className="space-y-2 text-sm text-[#888888]">
              <li>• Zhang et al. (ICML 2025): Automated Failure Attribution of LLM Multi-Agent Systems (Who&amp;When).</li>
              <li>• OpenTelemetry GenAI Agent Span Semantic Conventions.</li>
              <li>• LangGraph Checkpointed State Persistence.</li>
            </ul>
          </Panel>
          <Panel accent="orange">
            <SectionLabel index="06" label="HONEST LIMITATIONS" className="mb-3" />
            <h3 className="font-display text-xl font-bold uppercase mb-3">MVP Scope Boundaries</h3>
            <ul className="space-y-2 text-sm text-[#888888]">
              <li>• Evaluated on 10 controlled synthetic scenarios (F01–F05, P01–P05), not production traffic.</li>
              <li>• Mock tools approximate external behavior; sandbox pass does not guarantee production safety.</li>
              <li>• Returns &quot;Inconclusive&quot; when trace evidence cannot isolate a decisive step.</li>
            </ul>
          </Panel>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 py-16">
        <SectionLabel index="07" label="FREQUENTLY ASKED QUESTIONS" className="mb-3" />
        <h2 className="font-display text-3xl font-bold uppercase mb-8">Engineering FAQ</h2>
        <div className="space-y-2">
          {FAQS.map((item, idx) => {
            const open = openFaq === idx;
            return (
              <div key={item.q} className="border-2 border-[#2D2D2D] bg-[#111111]">
                <button
                  onClick={() => setOpenFaq(open ? null : idx)}
                  aria-expanded={open}
                  className="w-full px-5 py-4 flex items-center justify-between text-left font-display font-bold text-base hover:text-[#FFD600]"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${open ? 'rotate-180 text-[#FFD600]' : ''}`} />
                </button>
                {open && (
                  <div className="px-5 pb-4 text-sm text-[#888888] border-t border-[#1D1D1D] pt-3">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Final CTA */}
      <section className="border-t-2 border-[#2D2D2D] bg-[#FFD600] text-[#0A0A0A] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <div className="font-mono text-xs font-bold uppercase tracking-[2px] mb-2">
              READY TO INVESTIGATE
            </div>
            <h2 className="font-display text-3xl font-bold uppercase text-[#0A0A0A]">
              Inspect a Failed Run in the Forensic Workbench
            </h2>
          </div>
          <Link to="/app">
            <Button variant="secondary" size="lg">
              Open /app Workbench <ArrowRight className="w-4 h-4" />
            </Button>
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-[#0A0A0A] border-t-2 border-[#2D2D2D] py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-[#888888]">
          <span>AGENT AUTOPSY // AI FAILURE FORENSICS WORKBENCH</span>
          <span>TEAM: AVINASH SINGH PAL • JAMUNA T.G. • K. MONISHA • HARSHIT MALIK</span>
        </div>
      </footer>
    </div>
  );
};
