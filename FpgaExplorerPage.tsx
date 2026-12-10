import { useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { ContactShadows, Grid } from '@react-three/drei';
import { Cpu, Maximize2, Minimize2, RotateCcw } from 'lucide-react';
import { SmoothCameraRig } from '../components/three/CameraControls';
import { NexysA7Board3D } from '../components/three/NexysA7Board3D';
import {
  FPGA_EDUCATION_TOPICS,
  NEXYS_A7_COMPONENTS,
  SPI_FPGA_MODULES,
} from '../data/fpgaComponents';
import type { BoardVariant } from '../types/lab';

interface FpgaExplorerPageProps {
  boardVariant: BoardVariant;
}

const DEFAULT_CAM: [number, number, number] = [0, 4.6, 5.2];
const DEFAULT_TARGET: [number, number, number] = [0, 0, 0];

export function FpgaExplorerPage({ boardVariant }: FpgaExplorerPageProps) {
  const [selectedId, setSelectedId] = useState<string>('artix7-chip');
  const [camPos, setCamPos] = useState<[number, number, number]>(DEFAULT_CAM);
  const [camTarget, setCamTarget] = useState<[number, number, number]>(DEFAULT_TARGET);
  const [transitionKey, setTransitionKey] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activeTab, setActiveTab] = useState<'architecture' | 'education'>('architecture');
  const canvasWrapRef = useRef<HTMLDivElement>(null);

  const selected = NEXYS_A7_COMPONENTS.find((c) => c.id === selectedId) ?? NEXYS_A7_COMPONENTS[0];

  const focusOn = (pos: [number, number, number]) => {
    setCamTarget(pos);
    setCamPos([pos[0] + 1.4, pos[1] + 2.2, pos[2] + 2.4]);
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
          <span className="text-xs font-mono text-emerald-400 uppercase tracking-widest">
            Dashboard 1 — Standalone FPGA Hardware Lab
          </span>
          <h2 className="text-2xl font-display font-bold text-white">
            Digilent {boardVariant} Artix-7 3D Explorer
          </h2>
        </div>
        <div className="text-xs font-mono text-slate-400 bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-lg">
          Left-drag: Rotate | Wheel: Zoom | Right-drag: Pan | Double-click part: Focus
        </div>
      </div>

      {/* Main 3D + Component Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* 3D Viewport */}
        <div
          ref={canvasWrapRef}
          className="xl:col-span-8 lab-panel rounded-xl overflow-hidden relative h-[560px]"
        >
          <div className="absolute top-3 left-3 z-10 flex items-center gap-2">
            <span className="px-2.5 py-1 rounded bg-slate-950/90 border border-emerald-500/40 text-xs font-mono text-emerald-300">
              {boardVariant} ({boardVariant === 'Nexys A7-100T' ? 'XC7A100T-1CSG324C' : 'XC7A50T-1CSG324I'})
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
            <ambientLight intensity={0.65} />
            <directionalLight position={[5, 8, 5]} intensity={1.3} castShadow />
            <pointLight position={[-4, 4, -3]} intensity={0.6} color="#38bdf8" />
            <Grid infiniteGrid fadeDistance={18} cellColor="#0f2942" sectionColor="#164e63" position={[0, -0.07, 0]} />
            <NexysA7Board3D
              boardVariant={boardVariant}
              selectedId={selectedId}
              onSelectComponent={(id) => setSelectedId(id)}
              onDoubleClickComponent={(id, pos) => {
                setSelectedId(id);
                focusOn(pos);
              }}
            />
            <ContactShadows position={[0, -0.065, 0]} opacity={0.45} scale={12} blur={2} />
            <SmoothCameraRig
              cameraPosition={camPos}
              targetPosition={camTarget}
              transitionKey={transitionKey}
            />
          </Canvas>
        </div>

        {/* Component Selector + Detail Panel */}
        <div className="xl:col-span-4 space-y-4">
          <div className="lab-panel rounded-xl p-4">
            <h3 className="text-xs font-mono uppercase tracking-wider text-cyan-400 mb-2">
              19 Selectable Board Components
            </h3>
            <div className="grid grid-cols-2 gap-1.5 max-h-48 overflow-y-auto pr-1">
              {NEXYS_A7_COMPONENTS.map((comp) => (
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

          <div className="lab-panel rounded-xl p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-mono text-emerald-400">{selected.category}</span>
                <h3 className="text-base font-display font-bold text-white">{selected.name}</h3>
                <p className="text-xs font-mono text-cyan-300 mt-0.5">3D Position: {selected.positionLabel}</p>
              </div>
              <Cpu className="w-5 h-5 text-cyan-400 shrink-0" />
            </div>

            <div className="space-y-2.5 text-xs leading-relaxed">
              <div>
                <span className="text-slate-400 font-semibold block">Technical Description:</span>
                <p className="text-slate-200">{selected.description}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Function:</span>
                <p className="text-slate-200">{selected.function}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Working Principle:</span>
                <p className="text-slate-200">{selected.workingPrinciple}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Electrical Characteristics:</span>
                <p className="text-cyan-200 font-mono">{selected.electricalCharacteristics}</p>
              </div>
              <div>
                <span className="text-slate-400 font-semibold block">Role in FPGA Development:</span>
                <p className="text-slate-200">{selected.roleInFpgaDev}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-cyan-950/40 border border-cyan-500/30">
                <span className="text-cyan-300 font-semibold block">Relevance to This SPI Project:</span>
                <p className="text-slate-100">{selected.relevanceToProject}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Educational & 8-Module SPI Architecture Section */}
      <div className="lab-panel rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-lg font-display font-bold text-white">
              FPGA Architecture &amp; 8-Module SPI Master RTL Design
            </h3>
            <p className="text-xs text-slate-400">
              Switch between the project&apos;s SPI FPGA hardware architecture and Artix-7 fundamentals.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setActiveTab('architecture')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                activeTab === 'architecture'
                  ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border border-slate-700 text-slate-400'
              }`}
            >
              SPI FPGA Architecture (8 Modules)
            </button>
            <button
              onClick={() => setActiveTab('education')}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer ${
                activeTab === 'education'
                  ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-200'
                  : 'bg-slate-900 border border-slate-700 text-slate-400'
              }`}
            >
              FPGA Fundamentals (9 Topics)
            </button>
          </div>
        </div>

        {activeTab === 'architecture' ? (
          <div className="space-y-5">
            {/* Block interaction flow diagram */}
            <div className="p-4 rounded-xl bg-[#040812] border border-cyan-500/20 overflow-x-auto">
              <div className="text-xs font-mono text-cyan-300 mb-3">
                RTL MODULE INTERACTION FLOW (spi_system_top.sv)
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                {[
                  '4. Priority Arbitration Unit',
                  '8. SPI State Machine (FSM)',
                  '3. Chip Select Controller (CS1/CS2 + OE)',
                  '7. Adaptive Control Unit',
                  '2. Clock Divider (500k–4M)',
                  '1. SPI Master Controller (Mode 0)',
                  '5. Data Buffer (17B)',
                  '6. Error Detection Unit (CRC-8)',
                ].map((label, idx, arr) => (
                  <div key={label} className="flex items-center gap-2">
                    <span className="px-3 py-2 rounded-lg bg-slate-900 border border-cyan-500/35 text-cyan-100">
                      {label}
                    </span>
                    {idx < arr.length - 1 && <span className="text-cyan-400">→</span>}
                  </div>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {SPI_FPGA_MODULES.map((m) => (
                <div key={m.id} className="p-4 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-emerald-400">Module {m.id}</span>
                    <span className="text-[11px] font-mono text-cyan-300">{m.rtlFile}</span>
                  </div>
                  <h4 className="text-sm font-display font-bold text-white">{m.name}</h4>
                  <p className="text-xs text-slate-300 leading-relaxed">{m.role}</p>
                  <p className="text-[11px] font-mono text-slate-400">
                    Links: <span className="text-slate-200">{m.interactsWith}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {FPGA_EDUCATION_TOPICS.map((topic) => (
              <div key={topic.title} className="p-4 rounded-lg bg-slate-900/70 border border-slate-800 space-y-2">
                <h4 className="text-sm font-display font-bold text-cyan-300">{topic.title}</h4>
                <p className="text-xs text-slate-300 leading-relaxed">{topic.summary}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
