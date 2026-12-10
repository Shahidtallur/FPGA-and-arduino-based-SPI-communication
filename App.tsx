import { useEffect, useState } from 'react';
import { labApi } from './api/client';
import { Navbar } from './components/Navbar';
import { ArduinoExplorerPage } from './pages/ArduinoExplorerPage';
import { ConnectionDiagramPage } from './pages/ConnectionDiagramPage';
import { DocumentationPage } from './pages/DocumentationPage';
import { FpgaExplorerPage } from './pages/FpgaExplorerPage';
import { HomePage } from './pages/HomePage';
import { PerformanceAnalysisPage } from './pages/PerformanceAnalysisPage';
import { SimulationHistoryPage } from './pages/SimulationHistoryPage';
import { SpiSimulatorPage } from './pages/SpiSimulatorPage';
import type { BoardVariant, HardwareConfig, NavPage, SimulationState } from './types/lab';

export function App() {
  const [page, setPage] = useState<NavPage>('home');
  const [boardVariant, setBoardVariant] = useState<BoardVariant>('Nexys A7-100T');
  const [simState, setSimState] = useState<SimulationState | null>(null);
  const [hardwareConfig, setHardwareConfig] = useState<HardwareConfig | null>(null);
  const [wsConnected, setWsConnected] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const init = async () => {
      try {
        const [st, cfg] = await Promise.all([
          labApi.getSimulationState(),
          labApi.getHardwareConfig(),
        ]);
        if (!active) return;
        setSimState(st);
        setHardwareConfig(cfg);
        setBoardVariant(st.board_variant);
        setLoadError(null);
      } catch (e) {
        if (!active) return;
        setLoadError(e instanceof Error ? e.message : 'Unable to connect to FastAPI backend');
      }
    };
    void init();

    // WebSocket live connection
    const wsProto = window.location.protocol === 'https:' ? 'wss' : 'ws';
    const wsUrl = `${wsProto}://${window.location.host}/ws/simulation`;
    let ws: WebSocket | null = null;
    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = () => active && setWsConnected(true);
      ws.onclose = () => active && setWsConnected(false);
      ws.onerror = () => active && setWsConnected(false);
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data) as { type: string; data: SimulationState };
          if (msg.type === 'STATE_UPDATE' && active) {
            setSimState(msg.data);
            setBoardVariant(msg.data.board_variant);
          }
        } catch {
          // ignore malformed frames
        }
      };
    } catch {
      setWsConnected(false);
    }

    return () => {
      active = false;
      ws?.close();
    };
  }, []);

  const handleVariantChange = async (variant: BoardVariant) => {
    setBoardVariant(variant);
    const cfg = await labApi.setBoardVariant(variant);
    setHardwareConfig(cfg);
    const st = await labApi.getSimulationState();
    setSimState(st);
  };

  return (
    <div className="min-h-screen bg-[#04070f] lab-grid-bg flex flex-col">
      <Navbar
        currentPage={page}
        onNavigate={setPage}
        boardVariant={boardVariant}
        onChangeVariant={handleVariantChange}
        wsConnected={wsConnected}
        connectionStatus={simState?.connection_status ?? 'GREEN'}
      />

      {loadError && (
        <div className="max-w-[1680px] mx-auto px-4 pt-4 w-full">
          <div className="p-3 rounded-lg bg-rose-950/70 border border-rose-500/40 text-xs font-mono text-rose-200">
            Backend connection notice: {loadError}. Ensure FastAPI is running on port 8000.
          </div>
        </div>
      )}

      <main className="flex-1">
        {page === 'home' && <HomePage onNavigate={setPage} boardVariant={boardVariant} />}

        {page === 'fpga-explorer' && <FpgaExplorerPage boardVariant={boardVariant} />}

        {page === 'arduino-explorer' && <ArduinoExplorerPage />}

        {page === 'spi-simulator' && simState && hardwareConfig && (
          <SpiSimulatorPage
            boardVariant={boardVariant}
            simState={simState}
            hardwareConfig={hardwareConfig}
            onRefreshState={(s) => setSimState(s)}
          />
        )}

        {page === 'connection-diagram' && hardwareConfig && (
          <ConnectionDiagramPage boardVariant={boardVariant} hardwareConfig={hardwareConfig} />
        )}

        {page === 'simulation-history' && <SimulationHistoryPage />}

        {page === 'performance-analysis' && <PerformanceAnalysisPage />}

        {page === 'documentation' && <DocumentationPage />}

        {(page === 'spi-simulator' || page === 'connection-diagram') && (!simState || !hardwareConfig) && !loadError && (
          <div className="max-w-[1680px] mx-auto px-4 py-12 text-center font-mono text-sm text-cyan-300">
            Initializing virtual hardware simulation engine...
          </div>
        )}
      </main>

      <footer className="border-t border-slate-800/80 bg-[#03060d] py-3 px-4 text-center text-[11px] font-mono text-slate-500">
        Software-Only 3D FPGA &amp; Arduino SPI Engineering Laboratory — Virtual hardware simulation only; does not replace physical oscilloscope or PCB signal-integrity verification.
      </footer>
    </div>
  );
}

export default App;
