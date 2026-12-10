import { useEffect, useState } from 'react';
import { BarChart3, Download, FileText, Play } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { labApi } from '../api/client';

interface ExperimentMetricSet {
  system: string;
  clock_mode: string;
  packets_transmitted: number;
  successful_packets: number;
  failed_packets: number;
  retransmissions: number;
  avg_latency_us: number;
  throughput_kbps: number;
  packet_error_rate_pct: number;
  success_pct: number;
  priority_response_time_us: number;
  avg_recovery_time_us: number;
}

interface ExperimentItem {
  id: number;
  name: string;
  parameters: Record<string, number>;
  conventional: ExperimentMetricSet;
  adaptive_priority: ExperimentMetricSet;
  frequency_trace: Array<{ step: number; freq_khz: number }>;
  created_at: string;
}

export function PerformanceAnalysisPage() {
  const [experiments, setExperiments] = useState<ExperimentItem[]>([]);
  const [activeExp, setActiveExp] = useState<ExperimentItem | null>(null);
  const [name, setName] = useState('Noisy Industrial Monitoring Benchmark');
  const [numReq, setNumReq] = useState(24);
  const [noisePct, setNoisePct] = useState(20);
  const [convFreq, setConvFreq] = useState(4000000);
  const [seed, setSeed] = useState(42);
  const [running, setRunning] = useState(false);

  const loadExperiments = async () => {
    const data = (await labApi.listExperiments()) as unknown as ExperimentItem[];
    setExperiments(data);
    if (data.length > 0 && !activeExp) {
      setActiveExp(data[0]);
    }
  };

  useEffect(() => {
    void loadExperiments();
  }, []);

  const handleRunExperiment = async () => {
    setRunning(true);
    try {
      const created = (await labApi.runExperiment({
        name,
        num_requests: numReq,
        channel_noise_pct: noisePct,
        fixed_conventional_freq_hz: convFreq,
        high_priority_ratio: 0.35,
        seed,
      })) as unknown as ExperimentItem;
      setActiveExp(created);
      await loadExperiments();
    } finally {
      setRunning(false);
    }
  };

  const comparisonBarData = activeExp
    ? [
        {
          metric: 'Success %',
          Conventional: activeExp.conventional.success_pct,
          AdaptivePriority: activeExp.adaptive_priority.success_pct,
        },
        {
          metric: 'PER %',
          Conventional: activeExp.conventional.packet_error_rate_pct,
          AdaptivePriority: activeExp.adaptive_priority.packet_error_rate_pct,
        },
        {
          metric: 'Avg Latency (µs)',
          Conventional: activeExp.conventional.avg_latency_us,
          AdaptivePriority: activeExp.adaptive_priority.avg_latency_us,
        },
      ]
    : [];

  const priorityRespData = activeExp
    ? [
        {
          metric: 'High-Priority Response Time (µs)',
          Conventional: activeExp.conventional.priority_response_time_us,
          AdaptivePriority: activeExp.adaptive_priority.priority_response_time_us,
        },
        {
          metric: 'Throughput (kbps)',
          Conventional: activeExp.conventional.throughput_kbps,
          AdaptivePriority: activeExp.adaptive_priority.throughput_kbps,
        },
      ]
    : [];

  return (
    <div className="max-w-[1680px] mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
            Empirical Simulation Benchmark — Computed from Real SPI Runs
          </span>
          <h2 className="text-2xl font-display font-bold text-white">
            Performance Evaluation: Conventional SPI vs Adaptive Priority-Based SPI
          </h2>
        </div>

        <div className="flex gap-2 text-xs font-mono">
          <a
            href="/api/export/csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </a>
          <a
            href="/api/export/pdf"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white font-semibold"
          >
            <FileText className="w-3.5 h-3.5" /> PDF Report
          </a>
        </div>
      </div>

      {/* Experiment Runner */}
      <div className="lab-panel rounded-xl p-5 space-y-4">
        <h3 className="text-sm font-display font-bold text-white flex items-center gap-2">
          <BarChart3 className="w-4 h-4 text-cyan-400" /> Configure &amp; Run Comparison Experiment
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-6 gap-3 text-xs">
          <label className="md:col-span-2 space-y-1">
            <span className="text-slate-400 font-mono">Experiment Name</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Requests (5–200)</span>
            <input
              type="number"
              min={5}
              max={200}
              value={numReq}
              onChange={(e) => setNumReq(Number(e.target.value))}
              className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Channel Noise (%)</span>
            <input
              type="number"
              min={0}
              max={60}
              value={noisePct}
              onChange={(e) => setNoisePct(Number(e.target.value))}
              className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-slate-400 font-mono">Conv. Fixed Clock</span>
            <select
              value={convFreq}
              onChange={(e) => setConvFreq(Number(e.target.value))}
              className="w-full px-3 py-2 rounded bg-slate-950 border border-slate-700 text-white font-mono"
            >
              <option value={500000}>500 kHz</option>
              <option value={1000000}>1 MHz</option>
              <option value={2000000}>2 MHz</option>
              <option value={4000000}>4 MHz</option>
            </select>
          </label>
          <div className="flex items-end">
            <button
              disabled={running}
              onClick={handleRunExperiment}
              className="w-full py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" /> {running ? 'Running...' : 'RUN EXPERIMENT'}
            </button>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
          <span>Seed:</span>
          <input
            type="number"
            value={seed}
            onChange={(e) => setSeed(Number(e.target.value))}
            className="w-24 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-white"
          />
          {experiments.length > 0 && (
            <>
              <span className="ml-4">Saved Experiments:</span>
              <select
                value={activeExp?.id ?? ''}
                onChange={(e) => {
                  const found = experiments.find((x) => x.id === Number(e.target.value));
                  if (found) setActiveExp(found);
                }}
                className="px-2.5 py-1 rounded bg-slate-950 border border-slate-700 text-cyan-300"
              >
                {experiments.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    #{ex.id} — {ex.name}
                  </option>
                ))}
              </select>
            </>
          )}
        </div>
      </div>

      {activeExp ? (
        <>
          {/* Comparison Table */}
          <div className="lab-panel rounded-xl p-5 overflow-x-auto">
            <h3 className="text-base font-display font-bold text-white mb-3">
              Side-by-Side Comparison: {activeExp.name}
            </h3>
            <table className="w-full text-xs font-mono text-left">
              <thead>
                <tr className="border-b border-slate-700 text-cyan-300">
                  <th className="py-2 pr-4">Performance Metric</th>
                  <th className="py-2 pr-4">A. Conventional SPI</th>
                  <th className="py-2 pr-4">B. Adaptive Error-Resilient Priority SPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {[
                  ['Clock Strategy', activeExp.conventional.clock_mode, activeExp.adaptive_priority.clock_mode],
                  ['Successful Transmission %', `${activeExp.conventional.success_pct}%`, `${activeExp.adaptive_priority.success_pct}%`],
                  ['Packet Error Rate (PER)', `${activeExp.conventional.packet_error_rate_pct}%`, `${activeExp.adaptive_priority.packet_error_rate_pct}%`],
                  ['Average Latency', `${activeExp.conventional.avg_latency_us} µs`, `${activeExp.adaptive_priority.avg_latency_us} µs`],
                  ['Throughput', `${activeExp.conventional.throughput_kbps} kbps`, `${activeExp.adaptive_priority.throughput_kbps} kbps`],
                  ['Retransmissions', String(activeExp.conventional.retransmissions), String(activeExp.adaptive_priority.retransmissions)],
                  ['High-Priority Response Time', `${activeExp.conventional.priority_response_time_us} µs`, `${activeExp.adaptive_priority.priority_response_time_us} µs`],
                  ['Average Recovery Time', 'N/A (No Recovery)', `${activeExp.adaptive_priority.avg_recovery_time_us} µs`],
                ].map(([metric, a, b]) => (
                  <tr key={metric}>
                    <td className="py-2.5 pr-4 text-slate-300 font-semibold">{metric}</td>
                    <td className="py-2.5 pr-4 text-amber-300">{a}</td>
                    <td className="py-2.5 pr-4 text-emerald-300 font-bold">{b}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Comparison Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lab-panel rounded-xl p-4">
              <h4 className="text-xs font-mono text-cyan-300 mb-3">Reliability &amp; Latency Comparison</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={comparisonBarData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="metric" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0891b2', fontSize: 12 }} />
                    <Legend />
                    <Bar dataKey="Conventional" fill="#f59e0b" />
                    <Bar dataKey="AdaptivePriority" fill="#10b981" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lab-panel rounded-xl p-4">
              <h4 className="text-xs font-mono text-cyan-300 mb-3">Priority Response &amp; Throughput</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priorityRespData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="metric" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0891b2', fontSize: 12 }} />
                    <Legend />
                    <Bar dataKey="Conventional" fill="#ef4444" />
                    <Bar dataKey="AdaptivePriority" fill="#06b6d4" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="lab-panel rounded-xl p-4">
              <h4 className="text-xs font-mono text-cyan-300 mb-3">Adaptive SCLK Trajectory (kHz)</h4>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={activeExp.frequency_trace}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis dataKey="step" stroke="#94a3b8" fontSize={10} />
                    <YAxis stroke="#94a3b8" fontSize={10} />
                    <Tooltip contentStyle={{ backgroundColor: '#0f172a', borderColor: '#0891b2', fontSize: 12 }} />
                    <Line type="stepAfter" dataKey="freq_khz" stroke="#22d3ee" strokeWidth={2.5} dot={{ r: 3 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </>
      ) : (
        <div className="lab-panel rounded-xl p-10 text-center text-sm font-mono text-slate-400">
          Click &ldquo;RUN EXPERIMENT&rdquo; above to simulate both Conventional SPI and Adaptive Priority-Based SPI head-to-head.
        </div>
      )}
    </div>
  );
}
