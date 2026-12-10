import type { WaveformSample } from '../../types/lab';

interface SpiWaveformViewProps {
  samples: WaveformSample[];
  clockHz?: number;
  activeArduino?: number | null;
}

function renderDigitalTrace(
  samples: WaveformSample[],
  getter: (s: WaveformSample) => number,
  yHigh: number,
  yLow: number,
  stepW: number
): string {
  if (samples.length === 0) return '';
  let d = `M 0 ${getter(samples[0]) ? yHigh : yLow}`;
  for (let i = 1; i < samples.length; i++) {
    const x = i * stepW;
    const prevY = getter(samples[i - 1]) ? yHigh : yLow;
    const curY = getter(samples[i]) ? yHigh : yLow;
    d += ` L ${x} ${prevY} L ${x} ${curY}`;
  }
  d += ` L ${samples.length * stepW} ${getter(samples[samples.length - 1]) ? yHigh : yLow}`;
  return d;
}

export function SpiWaveformView({ samples, clockHz = 2000000, activeArduino }: SpiWaveformViewProps) {
  const stepW = 14;
  const width = Math.max(640, samples.length * stepW + 20);

  const traces = [
    { name: 'SCLK (JA3)', color: '#eab308', y: 24, fn: (s: WaveformSample) => s.sclk },
    { name: 'MOSI (JA1)', color: '#3b82f6', y: 66, fn: (s: WaveformSample) => s.mosi },
    { name: 'MISO (JA2)', color: '#22c55e', y: 108, fn: (s: WaveformSample) => s.miso },
    { name: 'CS1_N (JA4)', color: '#ef4444', y: 150, fn: (s: WaveformSample) => s.cs1 },
    { name: 'CS2_N (JA7)', color: '#f97316', y: 192, fn: (s: WaveformSample) => s.cs2 },
  ];

  return (
    <div className="lab-panel rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h3 className="text-sm font-display font-semibold text-white">
            Live SPI Mode 0 Logic Analyzer Waveform (CPOL=0, CPHA=0, MSB First)
          </h3>
          <p className="text-xs text-slate-400 font-mono">
            {samples.length > 0
              ? `Active Slave: Arduino ${activeArduino ?? '-'} | Clock: ${(clockHz / 1000).toFixed(0)} kHz | Captured transitions: ${samples.length}`
              : 'Execute an SPI transaction to capture bit-level SCLK, MOSI, MISO, CS1, and CS2 transitions.'}
          </p>
        </div>
      </div>

      {samples.length === 0 ? (
        <div className="h-36 flex items-center justify-center rounded-lg bg-slate-950/70 border border-slate-800 text-xs font-mono text-slate-500">
          Waiting for real SPI simulation transaction events...
        </div>
      ) : (
        <div className="overflow-x-auto rounded-lg bg-[#03060d] border border-slate-800 p-2">
          <div className="flex">
            <div className="w-28 shrink-0 pr-2 flex flex-col justify-between py-3 text-[11px] font-mono">
              {traces.map((t) => (
                <div key={t.name} style={{ color: t.color }} className="font-semibold">
                  {t.name}
                </div>
              ))}
            </div>
            <svg width={width} height={224} className="shrink-0">
              {samples.map((_, i) => (
                <line
                  key={i}
                  x1={i * stepW}
                  y1={0}
                  x2={i * stepW}
                  y2={220}
                  stroke="rgba(148,163,184,0.08)"
                  strokeWidth={1}
                />
              ))}
              {traces.map((t) => (
                <path
                  key={t.name}
                  d={renderDigitalTrace(samples, t.fn, t.y - 12, t.y + 12, stepW)}
                  stroke={t.color}
                  strokeWidth={2}
                  fill="none"
                />
              ))}
            </svg>
          </div>
        </div>
      )}
    </div>
  );
}
