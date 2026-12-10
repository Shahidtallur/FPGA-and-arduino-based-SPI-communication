import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Grid } from '@react-three/drei';
import { Maximize2, Microchip, Minimize2, RotateCcw } from 'lucide-react';
import { ArduinoUno3D } from '../components/three/ArduinoUno3D';
import { SmoothCameraRig } from '../components/three/CameraControls';
import { ARDUINO_PROTOCOLS_GUIDE, ARDUINO_UNO_COMPONENTS } from '../data/arduinoComponents';

const DEFAULT_CAM: [number, number, number] = [0, 3.8, 4.2];
const DEFAULT_TARGET: [number, number, number] = [0, 0, 0];

export function ArduinoExplorerPage() {
  const [selectedId, setSelectedId] = useState<string>('atmega328p');
  const [camPos, setCamPos] = useState<[number, number, number]>(DEFAULT_CAM);
  const [camTarget, setCamTarget] = useState<[number, number, number]>(DEFAULT_TARGET);
  const [transitionKey, setTransitionKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const selected = ARDUINO_UNO_COMPONENTS.find((c) => c.id === selectedId) ?? ARDUINO_UNO_COMPONENTS[0];

  const focusOn = (pos: [number, number, number]) => {
    setCamTarget(pos);
    setCamPos([pos[0] + 1.1, pos[1] + 1.9, pos[2] + 2.0]);
    setTransitionKey((k) => k + 1);
  };

  const resetCamera = () => {
    setCamPos(DEFAULT_CAM);
    setCamTarget(DEFAULT_TARGET);
    setTransitionKey((k) => k + 1);
  };

  const toggleFullscreen = async () => {
    if (!canvasWrapRef.current) return;
    if (!document.fullscreenElement) {
      await canvasWrapRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  return (
    <div className="max-w-[1680px] mx-auto px-4 py-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-widest">
            Dashboard 2 — Standalone Microcontroller Hardware Lab
          </span>
          <h2 className="text-2xl font-display font-bold text-white">
            Arduino Uno R3 (ATmega328P) 3D Explorer
          </h2>
        </div>
        <div className="text-xs font-mono text-slate-400 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-lg">
          Left-drag: Rotate | Wheel: Zoom | Right-drag: Pan | Double-click pin/part: Focus
        </div>
      </div>

      {/* Main 3D + Pin/Component Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div
          ref={canvasWrapRef}
          className="xl:col-span-8 lab-panel rounded-xl overflow-hidden relative h-[540px]"
        >
          <div className="absolute top-3 left-3 z-10 flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-950/90 border border-cyan-500/40 text-xs font-mono text-cyan-300">
              Arduino Uno R3 | 5.0V CMOS | SPI Slave Node
            </span>
          </div>

          <div className="absolute top-3 right-3 z-10 flex items-center gap-2">
            <button
              onClick={resetCamera}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-cyan-500/30 text-xs font-mono text-cyan-200 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Camera
            </button>
            <button
              onClick={toggleFullscreen}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-950/90 hover:bg-slate-800 border border-cyan-500/30 text-xs font-mono text-cyan-200 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              {isFullscreen ? 'Exit' : 'Fullscreen'}
            </button>
          </div>

          <Canvas shadows camera={{ position: DEFAULT_CAM, fov: 42 }}>
            <color attach="background" args={['#050914']} />
            <ambientLight intensity={0.7} />
            <directionalLight position={[4, 7, 4]} intensity={1.3} castShadow />
            <pointLight position={[-4, 4, -3]} intensity={0.6} color="#22d3ee" />
            <Grid infiniteGrid fadeDistance={16} cellColor="#0f2942" sectionColor="#164e63" position={[0, -0.06, 0]} />
            <ArduinoUno3D
              selectedId={selectedId}
              onSelectComponent={(id) => setSelectedId(id)}
              onDoubleClickComponent={(id, pos) => {
                setSelectedId(id);
                focusOn(pos);
              }}
            />
            <ContactShadows position={[0, -0.055, 0]} opacity={0.45} scale={10} blur={2} />
            <SmoothCameraRig
              cameraPosition={camPos}
              targetPosition={camTarget}
              transitionKey={transitionKey}
            />
          </Canvas>
        </div>

        <div className="xl:col-span-4 space-y-4">
          {/* Quick SPI Pin Highlight Buttons */}
          <div className="lab-panel rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-400">
              Hardware SPI Slave Pins (D10–D13)
            </h3>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { id: 'pin-d10-ss', label: 'D10=SS', cls: 'border-rose-500/60 text-rose-300 bg-rose-950/40' },
                { id: 'pin-d11-mosi', label: 'D11=MOSI', cls: 'border-blue-500/60 text-blue-300 bg-blue-950/40' },
                { id: 'pin-d12-miso', label: 'D12=MISO', cls: 'border-emerald-500/60 text-emerald-300 bg-emerald-950/40' },
                { id: 'pin-d13-sck', label: 'D13=SCK', cls: 'border-amber-500/60 text-amber-300 bg-amber-950/40' },
              ].map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    const found = ARDUINO_UNO_COMPONENTS.find((c) => c.id === b.id);
                    setSelectedId(b.id);
                    if (found) focusOn(found.position3D);
                  }}
                  className={`px-2 py-1.5 rounded border text-[11px] font-mono font-semibold cursor-pointer ${b.cls}`}
                >
                  {b.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-1.5 max-h-40 overflow-y-auto pr-1 pt-1">
              {ARDUINO_UNO_COMPONENTS.map((comp) => (
                <button
                  key={comp.id}
                  onClick={() => {
                    setSelectedId(comp.id);
                    focusOn(comp.position3D);
                  }}
                  className={`text-left px-2.5 py-1.5 rounded text-[11px] font-mono truncate border transition cursor-pointer ${
                    selectedId === comp.id
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                      : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {comp.name}
                </button>
              ))}
            </div>
          </div>

          <div className="lab-panel rounded-xl p-5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-cyan-400">{selected.category}</span>
                <h3 className="text-base font-display font-bold text-white">{selected.name}</h3>
                <p className="text-xs font-mono text-amber-300 mt-0.5">Pin / Package: {selected.pinNumber}</p>
              </div>
              <Microchip className="w-5 h-5 text-cyan-400 shrink-0" />
            </div>

            <div className="space-y-2 text-xs leading-relaxed">
              <div>
                <span className="text-slate-400 font-semibold block">Function:</span>
                <p className="text-slate-200">{selected.function}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">I/O Capability:</span>
                <p className="text-slate-200">{selected.ioCapability}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Working Principle:</span>
                <p className="text-slate-200">{selected.workingPrinciple}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Electrical Details:</span>
                <p className="text-cyan-200 font-mono">{selected.electricalDetails}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30">
                <span className="text-cyan-300 font-semibold block">Role in This Project:</span>
                <p className="text-slate-100">{selected.roleInProject}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SPI Slave Mode & Interfaces Explanation */}
      <div className="lab-panel rounded-xl p-6 space-y-4">
        <div>
          <h3 className="text-lg font-display font-bold text-white">
            How Arduino Uno Operates as an SPI Slave &amp; Peripheral Interfaces
          </h3>
          <p className="text-xs text-slate-300 mt-1">
            In this project, neither Arduino Uno generates SCLK. Each Arduino prepares a 17-byte CRC-8 sensor packet in its virtual mailbox buffer and waits passively until the Nexys A7 FPGA pulls its dedicated SS pin (D10) LOW and clocks out the bytes over D13 (SCK) / D12 (MISO).
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {ARDUINO_PROTOCOLS_GUIDE.map((proto) => (
            <div key={proto.name} className="p-4 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
              <h4 className="text-sm font-display font-bold text-cyan-300">{proto.name}</h4>
              <div className="text-[11px] font-mono text-slate-400">
                Pins: <span className="text-slate-200">{proto.wires}</span> | Speed:{' '}
                <span className="text-emerald-300">{proto.speed}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">{proto.role}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
