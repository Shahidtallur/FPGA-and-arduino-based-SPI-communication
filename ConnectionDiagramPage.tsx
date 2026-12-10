import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, Wrench } from 'lucide-react';
import { labApi } from '../api/client';
import { CircuitDiagramSVG } from '../components/panels/CircuitDiagramSVG';
import type { BoardVariant, HardwareConfig, WireDefinition } from '../types/lab';

interface ConnectionDiagramPageProps {
  boardVariant: BoardVariant;
  hardwareConfig: HardwareConfig;
}

export function ConnectionDiagramPage({ boardVariant, hardwareConfig }: ConnectionDiagramPageProps) {
  const [bypassLT, setBypassLT] = useState(false);
  const [dualCsFault, setDualCsFault] = useState(false);
  const [unverifiedPin, setUnverifiedPin] = useState(false);
  const [verification, setVerification] = useState<HardwareConfig['verification']>(
    hardwareConfig.verification
  );
  const [selectedWire, setSelectedWire] = useState<WireDefinition | null>(null);

  const runTest = async () => {
    const res = await labApi.verifyConnections({
      board_variant: boardVariant,
      bypass_level_translator: bypassLT,
      simulate_dual_cs_fault: dualCsFault,
      unverified_pin_override: unverifiedPin ? 'Z99_UNVERIFIED' : null,
    });
    setVerification(res);
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 py-6 space-y-6">
      <div>
        <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
          Single Source of Truth — Hardware Wiring &amp; XDC Verification
        </span>
        <h2 className="text-2xl font-display font-bold text-white">
          SPI Pin Mapping, Tri-State Level Translation &amp; Virtual Circuit Diagram
        </h2>
      </div>

      {/* Interactive SVG Circuit Diagram */}
      <CircuitDiagramSVG config={hardwareConfig} onSelectWire={(w) => setSelectedWire(w)} />

      {selectedWire && (
        <div className="lab-panel rounded-xl p-4 text-xs font-mono flex flex-wrap items-center justify-between gap-3 border-cyan-400/50">
          <div>
            <span className="text-cyan-300 font-bold">{selectedWire.signal} ({selectedWire.color_name})</span>:{' '}
            {selectedWire.source_board} [{selectedWire.source_pin}] → {selectedWire.dest_board} [{selectedWire.dest_pin}]
          </div>
          <div className="text-amber-300">{selectedWire.voltage_level}</div>
          <div className="text-emerald-400">{selectedWire.direction}</div>
        </div>
      )}

      {/* Logical vs Physical XDC Pin Mapping Table */}
      <div className="lab-panel rounded-xl p-5 overflow-x-auto space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-display font-bold text-white">
            Logical Connector Assignments vs Verified Digilent {hardwareConfig.board_info.xdc_file} Package Pins
          </h3>
          <span className="text-xs font-mono text-emerald-300">
            Target Part: {hardwareConfig.board_info.fpga_part} | I/O Bank: 3.3V LVCMOS33
          </span>
        </div>

        <table className="w-full text-xs font-mono text-left">
          <thead>
            <tr className="border-b border-slate-700 text-cyan-300">
              <th className="py-2 pr-3">SPI Signal</th>
              <th className="py-2 pr-3">1. Logical Connector</th>
              <th className="py-2 pr-3">2. Physical Package Pin (XDC)</th>
              <th className="py-2 pr-3">3. Arduino 1 Pin</th>
              <th className="py-2 pr-3">4. Arduino 2 Pin</th>
              <th className="py-2 pr-3">Voltage &amp; Safety Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800">
            {hardwareConfig.spi_mapping.map((row) => (
              <tr key={row.signal} className="hover:bg-slate-900/50">
                <td className="py-2.5 pr-3 font-bold text-white">{row.signal}</td>
                <td className="py-2.5 pr-3 text-cyan-200">{row.fpga_logical_pin}</td>
                <td className="py-2.5 pr-3 text-emerald-300">
                  {row.fpga_package_pin} ({row.fpga_iostandard})
                </td>
                <td className="py-2.5 pr-3 text-slate-200">{row.arduino1_pin}</td>
                <td className="py-2.5 pr-3 text-slate-200">{row.arduino2_pin}</td>
                <td className="py-2.5 pr-3 text-slate-300 max-w-md">{row.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Virtual Connection Verifier + Fault Simulation */}
      <div className="lab-panel rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-display font-bold text-white flex items-center gap-2">
              <Wrench className="w-4 h-4 text-cyan-400" /> Virtual Connection Verification &amp; Safety Checker
            </h3>
            <p className="text-xs text-slate-400">
              Test normal operation or inject electrical/logical wiring faults to observe GREEN / YELLOW / RED validation rules.
            </p>
          </div>
          <button
            onClick={runTest}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono font-bold text-xs cursor-pointer"
          >
            RUN VIRTUAL CONNECTION TEST
          </button>
        </div>

        <div className="flex flex-wrap gap-4 text-xs font-mono">
          <label className="flex items-center gap-2 cursor-pointer text-slate-200">
            <input type="checkbox" checked={bypassLT} onChange={(e) => setBypassLT(e.target.checked)} />
            Simulate Direct 5V Arduino MISO → 3.3V FPGA (Bypass Level Translator)
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-200">
            <input type="checkbox" checked={dualCsFault} onChange={(e) => setDualCsFault(e.target.checked)} />
            Simulate Simultaneous CS1=LOW &amp; CS2=LOW Fault
          </label>
          <label className="flex items-center gap-2 cursor-pointer text-slate-200">
            <input type="checkbox" checked={unverifiedPin} onChange={(e) => setUnverifiedPin(e.target.checked)} />
            Simulate Unverified Package Pin Warning
          </label>
        </div>

        <div className="flex items-center gap-3 p-3 rounded-lg bg-slate-950/90 border border-slate-800 text-xs font-mono">
          {verification.overall_status === 'GREEN' && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
          {verification.overall_status === 'YELLOW' && <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0" />}
          {verification.overall_status === 'RED' && <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />}
          <div>
            <div className="font-bold text-white">
              Overall Status: {verification.overall_status} ({verification.board_variant} — {verification.xdc_file})
            </div>
            <div className="text-amber-300 mt-0.5">{verification.disclaimer}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {verification.checks.map((c) => (
            <div key={c.check} className="p-3 rounded-lg bg-slate-900/80 border border-slate-800 space-y-1 text-xs">
              <div className="flex items-center justify-between font-mono">
                <span className="font-semibold text-white">{c.check}</span>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                    c.status === 'GREEN'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : c.status === 'YELLOW'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {c.status}
                </span>
              </div>
              <p className="text-slate-300 text-[11px]">{c.message}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
