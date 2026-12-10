export type NavPage =
  | 'home'
  | 'fpga-explorer'
  | 'arduino-explorer'
  | 'spi-simulator'
  | 'connection-diagram'
  | 'simulation-history'
  | 'performance-analysis'
  | 'documentation';

export type BoardVariant = 'Nexys A7-100T' | 'Nexys A7-50T';
export type PriorityLevel = 'HIGH' | 'MEDIUM' | 'LOW';
export type CheckStatus = 'GREEN' | 'YELLOW' | 'RED';

export interface Arduino1Readings {
  temperature: number;
  humidity: number;
  vibration: number;
  pressure: number;
}

export interface Arduino2Readings {
  temperature: number;
  gas: number;
  light: number;
  motion: 'DETECTED' | 'CLEAR';
}

export interface SpiPacketInfo {
  start_marker: string;
  protocol_version: string;
  request_id: number;
  arduino_id: number;
  priority_value: number;
  payload_length: number;
  total_length: number;
  crc_hex: string;
  crc_int: number;
  raw_bytes: number[];
  hex_string: string;
}

export interface PendingRequest {
  request_id: number;
  arduino_id: 1 | 2;
  priority: PriorityLevel;
  priority_value: number;
  arrival_timestamp: string;
  sequence_number: number;
  sensor_readings: Record<string, number | string>;
  packet: SpiPacketInfo;
  status: string;
  retries: number;
  error_injected: boolean;
  crc_status: string;
  latency_us: number;
  recovery_time_us: number;
}

export interface WaveformSample {
  step: number;
  phase: string;
  sclk: number;
  mosi: number;
  miso: number;
  cs1: number;
  cs2: number;
  byte_idx: number;
  bit_idx: number;
}

export interface SimulationState {
  board_variant: BoardVariant;
  fpga: {
    board_variant: BoardVariant;
    logic_voltage_v: number;
    spi_mode: number;
    cpol: number;
    cpha: number;
    cs1_state: 'LOW' | 'HIGH';
    cs2_state: 'LOW' | 'HIGH';
    active_arduino: number | null;
  };
  slaves: {
    '1': {
      arduino_id: 1;
      name: string;
      latest_readings: Record<string, number | string>;
      pending_mailbox_count: number;
      miso_driver_state: string;
      translator_oe: boolean;
    };
    '2': {
      arduino_id: 2;
      name: string;
      latest_readings: Record<string, number | string>;
      pending_mailbox_count: number;
      miso_driver_state: string;
      translator_oe: boolean;
    };
  };
  adaptive: {
    adaptive_enabled: boolean;
    current_freq_hz: number;
    current_freq_label: string;
    previous_freq_hz: number;
    previous_freq_label: string;
    error_rate_pct: number;
    retransmission_count: number;
    clean_streak: number;
    decision: string;
    reason: string;
    disclaimer: string;
  };
  arbitration: {
    selected_request_id: number | null;
    selected_arduino: number | null;
    selected_priority?: string;
    selected_priority_value?: number;
    arduino1_priority: string;
    arduino2_priority: string;
    comparison: string;
    reason: string;
    next_pending_request_id: number | null;
    next_pending_arduino?: number | null;
  };
  queue: PendingRequest[];
  completed_requests: PendingRequest[];
  last_transaction: {
    request: PendingRequest;
    spi: {
      spi_mode: number;
      cpol: number;
      cpha: number;
      clock_hz: number;
      active_arduino: number;
      cs1_state: string;
      cs2_state: string;
      miso_owner: string;
      unselected_miso_state: string;
      bytes_transferred: number;
      bits_transferred: number;
      transaction_duration_us: number;
      byte_transfers: Array<{
        byte_index: number;
        mosi_hex: string;
        miso_hex: string;
        mosi_bits: string;
        miso_bits: string;
      }>;
      waveform_samples: WaveformSample[];
    };
    attempts: Array<{
      attempt: number;
      status: string;
      clock_hz: number;
      fault_info?: Record<string, unknown>;
      verification: Record<string, unknown>;
      hex_string: string;
      duration_us: number;
    }>;
    completed_at: string;
  } | null;
  metrics: {
    packets_transmitted: number;
    packets_received: number;
    successful_packets: number;
    failed_packets: number;
    retransmissions: number;
    average_latency_us: number;
    average_recovery_us: number;
    throughput_kbps: number;
    packet_error_rate_pct: number;
    success_rate_pct: number;
    pending_count: number;
    completed_count: number;
  };
  inject_error_next: boolean;
  processing_paused: boolean;
  event_log: Array<{
    id: number;
    timestamp: string;
    source: string;
    level: string;
    message: string;
    details: Record<string, unknown>;
  }>;
  connection_status: CheckStatus;
}

export interface WireDefinition {
  id: string;
  signal: string;
  color: string;
  color_name: string;
  source_board: string;
  source_pin: string;
  dest_board: string;
  dest_pin: string;
  direction: string;
  voltage_level: string;
  status: CheckStatus;
}

export interface HardwareConfig {
  board_variant: BoardVariant;
  board_info: {
    name: string;
    fpga_part: string;
    xdc_file: string;
    logic_cells: number;
    bram_kb: number;
    dsp_slices: number;
    io_voltage_v: number;
    system_clock_mhz: number;
  };
  available_variants: BoardVariant[];
  spi_mapping: Array<{
    signal: string;
    fpga_logical_pin: string;
    fpga_package_pin: string;
    fpga_iostandard: string;
    xdc_verified: boolean;
    arduino1_pin: string;
    arduino2_pin: string;
    direction: string;
    voltage_fpga: string;
    voltage_arduino: string;
    translation_required: boolean;
    notes: string;
  }>;
  wires: WireDefinition[];
  sensors: {
    arduino_1: Array<Record<string, unknown>>;
    arduino_2: Array<Record<string, unknown>>;
  };
  verification: {
    board_variant: string;
    fpga_part: string;
    xdc_file: string;
    overall_status: CheckStatus;
    checks: Array<{
      check: string;
      status: CheckStatus;
      signal: string;
      logical_pin: string;
      package_pin: string;
      message: string;
    }>;
    disclaimer: string;
  };
}
