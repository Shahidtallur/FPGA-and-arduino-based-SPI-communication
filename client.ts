import type { BoardVariant, HardwareConfig, PriorityLevel, SimulationState } from '../types/lab';

const API_BASE = '/api';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `HTTP ${res.status}`);
  }
  return res.json() as Promise<T>;
}

export const labApi = {
  getHardwareConfig: (variant?: BoardVariant) =>
    request<HardwareConfig>(`/hardware/config${variant ? `?variant=${encodeURIComponent(variant)}` : ''}`),

  setBoardVariant: (board_variant: BoardVariant) =>
    request<HardwareConfig>('/hardware/variant', {
      method: 'POST',
      body: JSON.stringify({ board_variant }),
    }),

  verifyConnections: (payload: {
    board_variant: BoardVariant;
    bypass_level_translator: boolean;
    simulate_dual_cs_fault: boolean;
    unverified_pin_override?: string | null;
  }) =>
    request<HardwareConfig['verification']>('/hardware/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listRtlFiles: () => request<{ files: string[] }>('/rtl/files'),

  getRtlContent: (file: string) =>
    request<{ file: string; content: string }>(`/rtl/content?file=${encodeURIComponent(file)}`),

  getSimulationState: () => request<SimulationState>('/simulation/state'),

  submitRequest: (
    arduino_id: 1 | 2,
    priority: PriorityLevel,
    readings: Record<string, number | string>
  ) =>
    request<{ submitted: unknown; state: SimulationState }>('/simulation/submit', {
      method: 'POST',
      body: JSON.stringify({ arduino_id, priority, readings }),
    }),

  runArbitration: () =>
    request<{ decision: SimulationState['arbitration']; state: SimulationState }>('/simulation/arbitrate', {
      method: 'POST',
    }),

  executeNext: () =>
    request<{ executed: boolean; state: SimulationState }>('/simulation/execute-next', {
      method: 'POST',
    }),

  processAll: () =>
    request<{ processed_count: number; state: SimulationState }>('/simulation/process-all', {
      method: 'POST',
    }),

  pauseProcessing: () =>
    request<SimulationState>('/simulation/pause', { method: 'POST' }),

  injectErrorNext: (enabled: boolean) =>
    request<{ inject_error_next: boolean; state: SimulationState }>('/simulation/inject-error', {
      method: 'POST',
      body: JSON.stringify({ enabled }),
    }),

  configureAdaptive: (payload: { adaptive_enabled?: boolean; manual_freq_hz?: number }) =>
    request<SimulationState>('/simulation/adaptive', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  resetSimulation: () => request<SimulationState>('/simulation/reset', { method: 'POST' }),

  getHistory: () =>
    request<Array<Record<string, unknown>>>('/history/transactions?limit=100'),

  clearHistory: () =>
    request<{ deleted: number }>('/history/transactions', { method: 'DELETE' }),

  listExperiments: () => request<Array<Record<string, unknown>>>('/experiments'),

  runExperiment: (payload: {
    name: string;
    num_requests: number;
    channel_noise_pct: number;
    fixed_conventional_freq_hz: number;
    high_priority_ratio: number;
    seed: number;
  }) =>
    request<Record<string, unknown>>('/experiments/run', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
