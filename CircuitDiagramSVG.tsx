import type { HardwareConfig, WireDefinition } from '../../types/lab';

interface CircuitDiagramSVGProps {
  config: HardwareConfig;
  activeArduino?: number | null;
  highlightedSignal?: string | null;
  onSelectWire?: (wire: WireDefinition) => void;
}

export function CircuitDiagramSVG({
  config,
  activeArduino = null,
  highlightedSignal = null,
  onSelectWire,
}: CircuitDiagramSVGProps) {
  const findWire = (id: string) => config.wires.find((w) => w.id === id);

  const lineClass = (signal: string, isActive: boolean) => {
    const isHl = highlightedSignal === signal;
    return `transition-all cursor-pointer ${isHl || isActive ? 'opacity-100' : 'opacity-80 hover:opacity-100'}`;
  };

  return (
    <div className="w-full overflow-x-auto bg-[#040812] border border-cyan-500/20 rounded-xl p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 text-xs font-mono">
        <span className="text-cyan-300 font-semibold">
          INTERACTIVE ELECTRICAL SCHEMATIC ({config.board_variant} — {config.board_info.fpga_part})
        </span>
        <span className="text-slate-400">
          3.3V FPGA LVCMOS33 ↔ Tri-State 5V→3.3V Level Translators ↔ 5.0V Arduino Uno Slaves
        </span>
      </div>

      <svg viewBox="0 0 1120 500" className="w-full h-auto min-w-[760px]">
        <defs>
          <marker id="arrowBlue" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#3b82f6" />
          </marker>
          <marker id="arrowGreen" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#22c55e" />
          </marker>
          <marker id="arrowYellow" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto">
            <path d="M0,0 L0,6 L6,3 z" fill="#eab308" />
          </marker>
        </defs>

        {/* Arduino Uno 1 (Left) */}
        <rect
          x="35"
          y="70"
          width="240"
          height="320"
          rx="12"
          fill="#09384a"
          stroke={activeArduino === 1 ? '#22d3ee' : '#1e3a5f'}
          strokeWidth={activeArduino === 1 ? 3 : 1.5}
        />
        <text x="155" y="102" textAnchor="middle" fill="#e0f2fe" fontSize="14" fontWeight="bold" fontFamily="monospace">
          ARDUINO UNO 1 (SLAVE 1)
        </text>
        <text x="155" y="122" textAnchor="middle" fill="#7dd3fc" fontSize="11" fontFamily="monospace">
          ATmega328P | 5.0V Logic
        </text>

        {/* Arduino 1 Pins */}
        {[
          { label: 'D11 (MOSI IN)', y: 165, color: '#3b82f6' },
          { label: 'D12 (MISO OUT 5V)', y: 215, color: '#a855f7' },
          { label: 'D13 (SCK IN)', y: 265, color: '#eab308' },
          { label: 'D10 (SS / CS1)', y: 315, color: '#ef4444' },
          { label: 'GND (0V)', y: 360, color: '#64748b' },
        ].map((p) => (
          <g key={p.label}>
            <rect x="175" y={p.y - 12} width="95" height="24" rx="4" fill="#061424" stroke={p.color} />
            <text x="222" y={p.y + 4} textAnchor="middle" fill="#f8fafc" fontSize="10" fontFamily="monospace">
              {p.label}
            </text>
          </g>
        ))}

        {/* Virtual Sensors on Arduino 1 */}
        <rect x="48" y="152" width="118" height="215" rx="8" fill="#051320" stroke="#1e293b" />
        <text x="107" y="175" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="bold" fontFamily="monospace">
          SENSORS (A1)
        </text>
        <text x="58" y="202" fill="#cbd5e1" fontSize="10" fontFamily="monospace">Temp: D2</text>
        <text x="58" y="228" fill="#cbd5e1" fontSize="10" fontFamily="monospace">Humid: D2 (Bus)</text>
        <text x="58" y="254" fill="#cbd5e1" fontSize="10" fontFamily="monospace">Vib: A4/A5 I2C</text>
        <text x="58" y="280" fill="#cbd5e1" fontSize="10" fontFamily="monospace">Press: A4/A5 I2C</text>

        {/* Level Translator 1 */}
        <rect x="330" y="185" width="135" height="75" rx="8" fill="#3b0764" stroke="#a855f7" strokeWidth="1.5" />
        <text x="397" y="208" textAnchor="middle" fill="#f3e8ff" fontSize="10" fontWeight="bold" fontFamily="monospace">
          LVL TRANSLATOR 1
        </text>
        <text x="397" y="226" textAnchor="middle" fill="#d8b4fe" fontSize="9.5" fontFamily="monospace">
          5V → 3.3V Tri-State
        </text>
        <text x="397" y="244" textAnchor="middle" fill={activeArduino === 1 ? '#86efac' : '#94a3b8'} fontSize="9.5" fontFamily="monospace">
          OE = !CS1 ({activeArduino === 1 ? 'ACTIVE' : 'Hi-Z'})
        </text>

        {/* Nexys A7 FPGA (Center) */}
        <rect x="510" y="65" width="220" height="340" rx="12" fill="#08382a" stroke="#10b981" strokeWidth="2" />
        <text x="620" y="96" textAnchor="middle" fill="#ecfdf5" fontSize="14" fontWeight="bold" fontFamily="monospace">
          {config.board_variant.toUpperCase()}
        </text>
        <text x="620" y="116" textAnchor="middle" fill="#6ee7b7" fontSize="10.5" fontFamily="monospace">
          SPI MASTER | 3.3V LVCMOS33
        </text>
        <text x="620" y="134" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
          {config.board_info.fpga_part} ({config.board_info.xdc_file})
        </text>

        {/* FPGA JA Pins */}
        {[
          { label: 'JA1 (C17) MOSI', y: 165, color: '#3b82f6' },
          { label: 'JA2 (D18) MISO', y: 215, color: '#22c55e' },
          { label: 'JA3 (E18) SCLK', y: 265, color: '#eab308' },
          { label: 'JA4 (G17) CS1_N', y: 315, color: '#ef4444' },
          { label: 'JA7 (D17) CS2_N', y: 352, color: '#f97316' },
          { label: 'JA GND (0V)', y: 386, color: '#64748b' },
        ].map((p) => (
          <g key={p.label}>
            <rect x="530" y={p.y - 11} width="180" height="22" rx="4" fill="#041914" stroke={p.color} />
            <text x="620" y={p.y + 4} textAnchor="middle" fill="#f8fafc" fontSize="10" fontFamily="monospace">
              {p.label}
            </text>
          </g>
        ))}

        {/* Level Translator 2 */}
        <rect x="775" y="185" width="135" height="75" rx="8" fill="#3b0764" stroke="#a855f7" strokeWidth="1.5" />
        <text x="842" y="208" textAnchor="middle" fill="#f3e8ff" fontSize="10" fontWeight="bold" fontFamily="monospace">
          LVL TRANSLATOR 2
        </text>
        <text x="842" y="226" textAnchor="middle" fill="#d8b4fe" fontSize="9.5" fontFamily="monospace">
          5V → 3.3V Tri-State
        </text>
        <text x="842" y="244" textAnchor="middle" fill={activeArduino === 2 ? '#86efac' : '#94a3b8'} fontSize="9.5" fontFamily="monospace">
          OE = !CS2 ({activeArduino === 2 ? 'ACTIVE' : 'Hi-Z'})
        </text>

        {/* Arduino Uno 2 (Right) */}
        <rect
          x="950"
          y="70"
          width="150"
          height="320"
          rx="12"
          fill="#09384a"
          stroke={activeArduino === 2 ? '#22d3ee' : '#1e3a5f'}
          strokeWidth={activeArduino === 2 ? 3 : 1.5}
        />
        <text x="1025" y="102" textAnchor="middle" fill="#e0f2fe" fontSize="12" fontWeight="bold" fontFamily="monospace">
          ARDUINO UNO 2
        </text>
        <text x="1025" y="120" textAnchor="middle" fill="#7dd3fc" fontSize="10" fontFamily="monospace">
          SLAVE 2 | 5.0V
        </text>

        {[
          { label: 'D11 MOSI', y: 165, color: '#3b82f6' },
          { label: 'D12 MISO', y: 215, color: '#a855f7' },
          { label: 'D13 SCK', y: 265, color: '#eab308' },
          { label: 'D10 CS2', y: 315, color: '#f97316' },
          { label: 'GND 0V', y: 360, color: '#64748b' },
        ].map((p) => (
          <g key={p.label}>
            <rect x="962" y={p.y - 12} width="126" height="24" rx="4" fill="#061424" stroke={p.color} />
            <text x="1025" y={p.y + 4} textAnchor="middle" fill="#f8fafc" fontSize="10" fontFamily="monospace">
              {p.label}
            </text>
          </g>
        ))}

        {/* Sensors label Arduino 2 */}
        <text x="962" y="410" fill="#94a3b8" fontSize="9.5" fontFamily="monospace">
          Sensors: Temp(D3), Gas(A0), Light(A1), Motion(D2)
        </text>

        {/* WIRES */}
        {/* MOSI Blue */}
        <path
          d="M530,165 L270,165"
          stroke="#3b82f6"
          strokeWidth={highlightedSignal === 'MOSI' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowBlue)"
          className={lineClass('MOSI', activeArduino !== null)}
          onClick={() => findWire('wire-mosi-1') && onSelectWire?.(findWire('wire-mosi-1')!)}
        />
        <path
          d="M710,165 L962,165"
          stroke="#3b82f6"
          strokeWidth={highlightedSignal === 'MOSI' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowBlue)"
          className={lineClass('MOSI', activeArduino !== null)}
          onClick={() => findWire('wire-mosi-2') && onSelectWire?.(findWire('wire-mosi-2')!)}
        />

        {/* MISO Purple (5V->Translator) & Green (Translator->FPGA) */}
        <path
          d="M270,215 L330,215"
          stroke="#a855f7"
          strokeWidth="3"
          fill="none"
          onClick={() => findWire('wire-miso-a1-lt1') && onSelectWire?.(findWire('wire-miso-a1-lt1')!)}
        />
        <path
          d="M465,215 L530,215"
          stroke="#22c55e"
          strokeWidth={highlightedSignal === 'MISO' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowGreen)"
          onClick={() => findWire('wire-miso-lt1-fpga') && onSelectWire?.(findWire('wire-miso-lt1-fpga')!)}
        />
        <path
          d="M962,215 L910,215"
          stroke="#a855f7"
          strokeWidth="3"
          fill="none"
          onClick={() => findWire('wire-miso-a2-lt2') && onSelectWire?.(findWire('wire-miso-a2-lt2')!)}
        />
        <path
          d="M775,215 L710,215"
          stroke="#22c55e"
          strokeWidth={highlightedSignal === 'MISO' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowGreen)"
          onClick={() => findWire('wire-miso-lt2-fpga') && onSelectWire?.(findWire('wire-miso-lt2-fpga')!)}
        />

        {/* SCLK Yellow */}
        <path
          d="M530,265 L270,265"
          stroke="#eab308"
          strokeWidth={highlightedSignal === 'SCLK' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowYellow)"
          onClick={() => findWire('wire-sclk-1') && onSelectWire?.(findWire('wire-sclk-1')!)}
        />
        <path
          d="M710,265 L962,265"
          stroke="#eab308"
          strokeWidth={highlightedSignal === 'SCLK' ? 4 : 2.5}
          fill="none"
          markerEnd="url(#arrowYellow)"
          onClick={() => findWire('wire-sclk-2') && onSelectWire?.(findWire('wire-sclk-2')!)}
        />

        {/* CS1 Red + OE tap */}
        <path
          d="M530,315 L270,315"
          stroke="#ef4444"
          strokeWidth={highlightedSignal === 'CS1' || activeArduino === 1 ? 4 : 2.5}
          fill="none"
          onClick={() => findWire('wire-cs1') && onSelectWire?.(findWire('wire-cs1')!)}
        />
        <path d="M397,315 L397,260" stroke="#ef4444" strokeDasharray="4 3" strokeWidth="1.8" fill="none" />

        {/* CS2 Orange + OE tap */}
        <path
          d="M710,352 L842,352 L842,315 L962,315"
          stroke="#f97316"
          strokeWidth={highlightedSignal === 'CS2' || activeArduino === 2 ? 4 : 2.5}
          fill="none"
          onClick={() => findWire('wire-cs2') && onSelectWire?.(findWire('wire-cs2')!)}
        />
        <path d="M842,315 L842,260" stroke="#f97316" strokeDasharray="4 3" strokeWidth="1.8" fill="none" />

        {/* GND Black/Slate */}
        <path d="M530,386 L300,386 L300,360 L270,360" stroke="#475569" strokeWidth="2.5" fill="none" />
        <path d="M710,386 L930,386 L930,360 L962,360" stroke="#475569" strokeWidth="2.5" fill="none" />
      </svg>
    </div>
  );
}
