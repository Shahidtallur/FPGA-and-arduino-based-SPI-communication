import { useEffect, useState } from 'react';
import { BookOpen, Code2, FileCode2 } from 'lucide-react';
import { labApi } from '../api/client';

export function DocumentationPage() {
  const [rtlFiles, setRtlFiles] = useState<string[]>([]);
  const [selectedFile, setSelectedFile] = useState<string>('spi_system_top.sv');
  const [fileContent, setFileContent] = useState<string>('');

  useEffect(() => {
    void (async () => {
      const list = await labApi.listRtlFiles();
      setRtlFiles(list.files);
      if (list.files.length > 0) {
        const first = list.files.includes('spi_system_top.sv') ? 'spi_system_top.sv' : list.files[0];
        setSelectedFile(first);
        const content = await labApi.getRtlContent(first);
        setFileContent(content.content);
      }
    })();
  }, []);

  const loadFile = async (f: string) => {
    setSelectedFile(f);
    const res = await labApi.getRtlContent(f);
    setFileContent(res.content);
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 py-6 space-y-6">
      <div>
        <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
          ECE Mini-Project Specification, Protocol Frame &amp; SystemVerilog RTL
        </span>
        <h2 className="text-2xl font-display font-bold text-white">
          Project Documentation &amp; Synthesizable RTL Source
        </h2>
      </div>

      {/* Packet Format & Architecture Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="lab-panel rounded-xl p-5 space-y-3">
          <h3 className="text-base font-display font-bold text-white flex items-center gap-2">
            <BookOpen className="w-4 h-4 text-cyan-400" /> 17-Byte Documented SPI Packet Format
          </h3>
          <table className="w-full text-xs font-mono text-left">
            <thead>
              <tr className="border-b border-slate-700 text-cyan-300">
                <th className="py-1.5 pr-3">Byte Offset</th>
                <th className="py-1.5 pr-3">Field</th>
                <th className="py-1.5 pr-3">Encoding / Purpose</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              <tr><td className="py-1.5 pr-3">0</td><td className="text-white">Start Marker</td><td>0xAA synchronization preamble</td></tr>
              <tr><td className="py-1.5 pr-3">1</td><td className="text-white">Protocol Version</td><td>0x01</td></tr>
              <tr><td className="py-1.5 pr-3">2–3</td><td className="text-white">Request ID</td><td>uint16 big-endian</td></tr>
              <tr><td className="py-1.5 pr-3">4</td><td className="text-white">Arduino ID</td><td>0x01 (Slave 1) or 0x02 (Slave 2)</td></tr>
              <tr><td className="py-1.5 pr-3">5</td><td className="text-white">Priority</td><td>3=HIGH, 2=MEDIUM, 1=LOW</td></tr>
              <tr><td className="py-1.5 pr-3">6</td><td className="text-white">Payload Length</td><td>0x09 (9 sensor payload bytes)</td></tr>
              <tr><td className="py-1.5 pr-3">7–15</td><td className="text-white">Sensor Payload</td><td>Packed big-endian scaled manual sensor values</td></tr>
              <tr><td className="py-1.5 pr-3">16</td><td className="text-white">CRC-8-CCITT</td><td>Polynomial 0x07 checksum over bytes 0..15</td></tr>
            </tbody>
          </table>
        </div>

        <div className="lab-panel rounded-xl p-5 space-y-3 text-xs leading-relaxed text-slate-300">
          <h3 className="text-base font-display font-bold text-white flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-400" /> Key Engineering Guarantees
          </h3>
          <ul className="space-y-2 list-disc list-inside">
            <li>
              <strong className="text-white">Software-Only Virtual Simulation:</strong> Requires no physical FPGA, Arduinos, sensors, or breadboard wiring. All telemetry is manually entered or deterministically simulated.
            </li>
            <li>
              <strong className="text-white">Master-Slave Fidelity:</strong> Nexys A7 generates SCLK (Mode 0, CPOL=0, CPHA=0) and mutually exclusive active-low CS1/CS2; Arduinos respond strictly as slaves.
            </li>
            <li>
              <strong className="text-white">Tri-State MISO Isolation:</strong> Level Translator 1 OE follows !CS1 and Level Translator 2 OE follows !CS2, preventing 5V-to-3.3V damage and MISO bus contention.
            </li>
            <li>
              <strong className="text-white">Official Digilent XDC Constraints:</strong> Pmod JA1–JA4 &amp; JA7 map to verified CSG324 package pins C17, D18, E18, G17, D17 (LVCMOS33) for both Nexys A7-100T and Nexys A7-50T.
            </li>
          </ul>
        </div>
      </div>

      {/* Live RTL & XDC Viewer */}
      <div className="lab-panel rounded-xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-base font-display font-bold text-white flex items-center gap-2">
            <FileCode2 className="w-4 h-4 text-cyan-400" /> SystemVerilog RTL &amp; Digilent XDC Constraints Browser
          </h3>
          <div className="flex flex-wrap gap-1.5">
            {rtlFiles.map((f) => (
              <button
                key={f}
                onClick={() => loadFile(f)}
                className={`px-2.5 py-1 rounded text-xs font-mono border cursor-pointer ${
                  selectedFile === f
                    ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>
        <pre className="p-4 rounded-lg bg-[#03060d] border border-slate-800 text-xs font-mono text-cyan-100 overflow-x-auto max-h-[500px] overflow-y-auto">
          {fileContent}
        </pre>
      </div>
    </div>
  );
}
