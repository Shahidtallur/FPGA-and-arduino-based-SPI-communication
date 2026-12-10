import { useEffect, useState } from 'react';
import { Download, FileText, RefreshCw, Trash2 } from 'lucide-react';
import { labApi } from '../api/client';

interface TxHistoryRow {
  id: number;
  request_id: number;
  arduino_id: number;
  priority: string;
  board_variant: string;
  spi_freq_hz: number;
  hex_packet: string;
  crc_hex: string;
  sensor_readings: Record<string, unknown>;
  status: string;
  retries: number;
  error_injected: boolean;
  latency_us: number;
  recovery_time_us: number;
  created_at: string;
}

export function SimulationHistoryPage() {
  const [rows, setRows] = useState<TxHistoryRow[]>([]);
  const [loading, setLoading] = useState(false);

  const loadHistory = async () => {
    setLoading(true);
    try {
      const data = await labApi.getHistory();
      setRows(data as unknown as TxHistoryRow[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const handleClear = async () => {
    await labApi.clearHistory();
    await loadHistory();
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 py-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
            SQLite Persistent Laboratory Database
          </span>
          <h2 className="text-2xl font-display font-bold text-white">
            SPI Transaction History &amp; Engineering Exports
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
          <button
            onClick={loadHistory}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <a
            href="/api/export/csv"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/90 hover:bg-emerald-500 text-white font-semibold"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV (Pandas)
          </a>
          <a
            href="/api/export/pdf"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600/90 hover:bg-blue-500 text-white font-semibold"
          >
            <FileText className="w-3.5 h-3.5" /> Export PDF Report
          </a>
          <button
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-200 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear History
          </button>
        </div>
      </div>

      <div className="lab-panel rounded-xl p-4 overflow-x-auto">
        {rows.length === 0 ? (
          <div className="py-12 text-center text-sm font-mono text-slate-400">
            No persisted transactions yet. Submit and execute SPI requests in Dashboard 3 (SPI Project Simulator) to record them in SQLite.
          </div>
        ) : (
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-700 text-cyan-300">
                <th className="py-2 pr-3">Req ID</th>
                <th className="py-2 pr-3">Arduino</th>
                <th className="py-2 pr-3">Priority</th>
                <th className="py-2 pr-3">Clock</th>
                <th className="py-2 pr-3">CRC-8</th>
                <th className="py-2 pr-3">Retries</th>
                <th className="py-2 pr-3">Latency</th>
                <th className="py-2 pr-3">Recovery</th>
                <th className="py-2 pr-3">Sensor Payload</th>
                <th className="py-2 pr-3">Hex Frame</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-3 text-cyan-300 font-bold">#{r.request_id}</td>
                  <td className="py-2 pr-3">Arduino {r.arduino_id}</td>
                  <td className="py-2 pr-3">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] ${
                        r.priority === 'HIGH'
                          ? 'bg-rose-500/20 text-rose-300'
                          : r.priority === 'MEDIUM'
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      {r.priority}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{(r.spi_freq_hz / 1000).toFixed(0)} kHz</td>
                  <td className="py-2 pr-3 text-emerald-300">{r.crc_hex}</td>
                  <td className="py-2 pr-3">{r.retries}</td>
                  <td className="py-2 pr-3">{r.latency_us} µs</td>
                  <td className="py-2 pr-3">{r.recovery_time_us > 0 ? `${r.recovery_time_us} µs` : '-'}</td>
                  <td className="py-2 pr-3 text-slate-300 max-w-xs truncate">
                    {JSON.stringify(r.sensor_readings)}
                  </td>
                  <td className="py-2 pr-3 text-cyan-200/80 max-w-xs truncate">{r.hex_packet}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
