import {
  Activity,
  BarChart3,
  BookOpen,
  Cable,
  Cpu,
  History,
  Home,
  Microchip,
  Radio,
} from 'lucide-react';
import type { BoardVariant, CheckStatus, NavPage } from '../types/lab';

interface NavbarProps {
  currentPage: NavPage;
  onNavigate: (page: NavPage) => void;
  boardVariant: BoardVariant;
  onChangeVariant: (v: BoardVariant) => void;
  wsConnected: boolean;
  connectionStatus: CheckStatus;
}

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: typeof Home }> = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'fpga-explorer', label: 'FPGA Explorer', icon: Cpu },
  { id: 'arduino-explorer', label: 'Arduino Explorer', icon: Microchip },
  { id: 'spi-simulator', label: 'SPI Project Simulator', icon: Radio },
  { id: 'connection-diagram', label: 'Connection Diagram', icon: Cable },
  { id: 'simulation-history', label: 'Simulation History', icon: History },
  { id: 'performance-analysis', label: 'Performance Analysis', icon: BarChart3 },
  { id: 'documentation', label: 'Project Documentation', icon: BookOpen },
];

export function Navbar({
  currentPage,
  onNavigate,
  boardVariant,
  onChangeVariant,
  wsConnected,
  connectionStatus,
}: NavbarProps) {
  return (
    <header className="sticky top-0 z-40 border-b border-cyan-500/20 bg-[#050a14]/95 backdrop-blur-md">
      <div className="max-w-[1680px] mx-auto px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-cyan-500/25 to-blue-600/30 border border-cyan-400/40 flex items-center justify-center shadow-lg shadow-cyan-500/10">
            <Activity className="w-5 h-5 text-cyan-300" />
          </div>
          <div>
            <div className="text-xs font-mono uppercase tracking-widest text-cyan-400">
              Software-Only 3D Hardware Lab
            </div>
            <h1 className="text-sm md:text-base font-display font-bold text-white leading-tight">
              Adaptive Error-Resilient FPGA–Arduino SPI System
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-900/90 border border-slate-700/80">
            <span className="text-slate-400 font-mono">FPGA:</span>
            <select
              value={boardVariant}
              onChange={(e) => onChangeVariant(e.target.value as BoardVariant)}
              className="bg-transparent text-cyan-300 font-mono font-semibold focus:outline-none cursor-pointer"
            >
              <option value="Nexys A7-100T" className="bg-slate-900">
                Nexys A7-100T (XC7A100T)
              </option>
              <option value="Nexys A7-50T" className="bg-slate-900">
                Nexys A7-50T (XC7A50T)
              </option>
            </select>
          </div>

          <span
            className={`px-2.5 py-1 rounded-md font-mono border ${
              connectionStatus === 'GREEN'
                ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                : connectionStatus === 'YELLOW'
                ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                : 'bg-rose-950/60 border-rose-500/40 text-rose-300'
            }`}
          >
            BUS: {connectionStatus}
          </span>

          <span
            className={`px-2.5 py-1 rounded-md font-mono border flex items-center gap-1.5 ${
              wsConnected
                ? 'bg-cyan-950/50 border-cyan-500/40 text-cyan-300'
                : 'bg-slate-900 border-slate-700 text-slate-400'
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${wsConnected ? 'bg-cyan-400 animate-pulse' : 'bg-slate-500'}`} />
            {wsConnected ? 'WS LIVE' : 'REST'}
          </span>
        </div>
      </div>

      <nav className="max-w-[1680px] mx-auto px-4 pb-2 flex items-center gap-1.5 overflow-x-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = currentPage === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                active
                  ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/50 shadow-sm shadow-cyan-500/20'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/70 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </header>
  );
}
