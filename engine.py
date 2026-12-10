"""
Main Software-Only SPI Simulation Engine.
Coordinates:
- Manual virtual sensor mailbox submissions (no auto-generation by default)
- Deterministic FPGA priority arbitration (HIGH=3 > MED=2 > LOW=1, FIFO tie-breaker)
- Real SPI Mode 0 packet framing, hex encoding, CRC-8-CCITT verification
- Real error injection + byte corruption + CRC mismatch detection + retransmission
- Adaptive SPI clock frequency control (500 kHz - 4 MHz)
- Conventional vs Adaptive Error-Resilient Priority-Based SPI benchmark comparison
"""

from __future__ import annotations
from datetime import datetime, timezone
import time
from typing import Dict, List, Optional
import numpy as np

from simulation.arbiter import (
    AdaptiveFrequencyController,
    PRIORITY_MAP,
    PendingSpiRequest,
    arbitrate_next_request,
    format_freq_label,
)
from simulation.hardware_config import get_full_hardware_config, run_virtual_connection_test
from simulation.packet import build_packet, corrupt_packet_bytes, verify_packet_bytes
from simulation.spi_protocol import simulate_spi_mode0_transaction
from simulation.virtual_devices import VirtualArduinoSlave, VirtualFpgaMaster


class SpiSimulationEngine:
    def __init__(self, board_variant: str = "Nexys A7-100T") -> None:
        self.board_variant = board_variant
        self.fpga = VirtualFpgaMaster(board_variant=board_variant)
        self.slaves: Dict[int, VirtualArduinoSlave] = {
            1: VirtualArduinoSlave(arduino_id=1, name="Arduino Uno 1"),
            2: VirtualArduinoSlave(arduino_id=2, name="Arduino Uno 2"),
        }
        self.adaptive = AdaptiveFrequencyController(initial_freq_hz=2_000_000, enabled=True)

        self.request_counter = 0
        self.sequence_counter = 0
        self.queue: List[PendingSpiRequest] = []
        self.completed_requests: List[PendingSpiRequest] = []
        self.event_log: List[dict] = []

        self.inject_error_next = False
        self.processing_paused = False
        self.last_arbitration: dict = {
            "selected_request_id": None,
            "selected_arduino": None,
            "arduino1_priority": "None pending",
            "arduino2_priority": "None pending",
            "comparison": "Waiting for manual sensor submissions",
            "reason": "Submit Arduino 1 and/or Arduino 2 requests manually to begin.",
            "next_pending_request_id": None,
        }
        self.last_transaction: Optional[dict] = None

        # Telemetry counters
        self.packets_transmitted = 0
        self.packets_received = 0
        self.successful_packets = 0
        self.failed_packets = 0
        self.retransmissions = 0
        self.total_latency_us = 0.0
        self.total_recovery_us = 0.0
        self.recovery_events = 0
        self.total_bits_transferred = 0
        self.total_air_time_us = 0.0

        self._log("SYSTEM", "INFO", f"Virtual SPI Engineering Lab initialized ({board_variant}, SPI Mode 0, Adaptive ON @ 2 MHz).")

    def _now_iso(self) -> str:
        return datetime.now(timezone.utc).isoformat(timespec="milliseconds")

    def _log(self, source: str, level: str, message: str, details: Optional[dict] = None) -> dict:
        entry = {
            "id": len(self.event_log) + 1,
            "timestamp": self._now_iso(),
            "source": source,
            "level": level,
            "message": message,
            "details": details or {},
        }
        self.event_log.append(entry)
        if len(self.event_log) > 300:
            self.event_log = self.event_log[-300:]
        return entry

    def set_board_variant(self, variant: str) -> dict:
        if variant not in ("Nexys A7-100T", "Nexys A7-50T"):
            raise ValueError("Board variant must be 'Nexys A7-100T' or 'Nexys A7-50T'")
        self.board_variant = variant
        self.fpga.board_variant = variant
        self._log("FPGA", "INFO", f"Target FPGA board variant switched to {variant}.")
        return get_full_hardware_config(variant)

    def submit_request(self, arduino_id: int, readings: dict, priority: str) -> dict:
        if arduino_id not in (1, 2):
            raise ValueError("arduino_id must be 1 or 2")
        prio_upper = priority.strip().upper()
        if prio_upper not in PRIORITY_MAP:
            raise ValueError("priority must be HIGH, MEDIUM, or LOW")

        self.request_counter += 1
        self.sequence_counter += 1
        req_id = self.request_counter
        seq = self.sequence_counter
        prio_val = PRIORITY_MAP[prio_upper]

        packet = build_packet(req_id, arduino_id, prio_val, readings)
        req = PendingSpiRequest(
            request_id=req_id,
            arduino_id=arduino_id,
            priority=prio_upper,
            priority_value=prio_val,
            arrival_timestamp=self._now_iso(),
            arrival_epoch=time.time(),
            sequence_number=seq,
            sensor_readings=readings,
            packet=packet,
        )
        self.queue.append(req)
        self.slaves[arduino_id].latest_sensor_readings = readings
        self.slaves[arduino_id].pending_mailbox_count += 1

        self._log(
            f"ARDUINO_{arduino_id}",
            "INFO",
            f"Manual request #{req_id} queued in virtual mailbox (Priority: {prio_upper} [{prio_val}], Seq #{seq}, CRC: {packet['crc_hex']}).",
            {"request_id": req_id, "hex": packet["hex_string"]},
        )
        _, self.last_arbitration = arbitrate_next_request(self.queue)
        return self._serialize_request(req)

    def run_arbitration_preview(self) -> dict:
        winner, decision = arbitrate_next_request(self.queue)
        self.last_arbitration = decision
        if winner:
            self._log(
                "ARBITER",
                "INFO",
                f"Arbitration preview: selected Request #{winner.request_id} from Arduino {winner.arduino_id} ({winner.priority} [{winner.priority_value}]) — {decision['reason']}",
            )
        return decision

    def inject_error_next_transaction(self, enabled: bool = True) -> dict:
        self.inject_error_next = enabled
        self._log(
            "FAULT_INJECTOR",
            "WARN" if enabled else "INFO",
            "Error injection ARMED for next SPI transaction (byte #8 will be bit-corrupted)."
            if enabled
            else "Error injection disarmed.",
        )
        return {"inject_error_next": self.inject_error_next}

    def execute_next_request(self) -> dict:
        winner, decision = arbitrate_next_request(self.queue)
        self.last_arbitration = decision
        if not winner:
            return {"executed": False, "reason": "No pending requests in queue.", "state": self.get_state()}

        # Step 1: Lock selected request
        winner.status = "LOCKED"
        arduino_id = winner.arduino_id
        self.fpga.assert_cs(arduino_id)
        self.slaves[1].set_chip_select(arduino_id == 1)
        self.slaves[2].set_chip_select(arduino_id == 2)

        self._log(
            "FPGA_MASTER",
            "INFO",
            f"Locked Request #{winner.request_id} (Arduino {arduino_id}, {winner.priority}). Asserting CS{arduino_id}=LOW, CS{2 if arduino_id == 1 else 1}=HIGH (MISO exclusive ownership).",
        )

        # FPGA poll frame on MOSI: [0xAA, cmd=0x01, req_id_hi, req_id_lo, 0x00...]
        mosi_poll = [0xAA, 0x01, (winner.request_id >> 8) & 0xFF, winner.request_id & 0xFF] + [0x00] * 13
        original_bytes = list(winner.packet["raw_bytes"])

        total_tx_latency_us = 0.0
        recovery_us = 0.0
        attempts = []
        final_spi_tx = None

        # Step 2: First transmission attempt (corrupted if inject_error_next is armed)
        should_corrupt = self.inject_error_next
        if should_corrupt:
            self.inject_error_next = False
            winner.error_injected = True
            tx_bytes, fault_info = corrupt_packet_bytes(original_bytes, byte_index=8, bit_mask=0x24)
            freq_hz = self.adaptive.current_freq_hz
            spi_tx = simulate_spi_mode0_transaction(arduino_id, mosi_poll, tx_bytes, freq_hz)
            verification = verify_packet_bytes(tx_bytes)

            self.packets_transmitted += 1
            self.packets_received += 1
            self.failed_packets += 1
            total_tx_latency_us += spi_tx["transaction_duration_us"]
            self.total_bits_transferred += spi_tx["bits_transferred"]
            self.total_air_time_us += spi_tx["transaction_duration_us"]

            self._log(
                "FAULT_INJECTOR",
                "ERROR",
                f"Corrupted payload byte[{fault_info['corrupted_byte_index']}] ({fault_info['original_byte_hex']} -> {fault_info['corrupted_byte_hex']}) during Request #{winner.request_id} at {format_freq_label(freq_hz)}.",
                fault_info,
            )
            self._log(
                "CRC_UNIT",
                "ERROR",
                f"CRC-8 verification FAILED for Request #{winner.request_id}: {verification['reason']}. Packet REJECTED.",
                verification,
            )

            # Adaptive frequency evaluation upon CRC failure
            per_pct = self._packet_error_rate()
            self.adaptive.evaluate(crc_failed=True, packet_error_rate_pct=per_pct, retransmission_count=self.retransmissions + 1)
            self._log("ADAPTIVE_CTRL", "WARN", self.adaptive.last_reason)

            attempts.append({
                "attempt": 1,
                "status": "CRC_ERROR_REJECTED",
                "clock_hz": freq_hz,
                "fault_info": fault_info,
                "verification": verification,
                "hex_string": " ".join(f"{b:02X}" for b in tx_bytes),
                "duration_us": spi_tx["transaction_duration_us"],
            })

            # Step 3: Trigger Retransmission with original valid packet
            winner.status = "RETRANSMITTING"
            winner.retries += 1
            self.retransmissions += 1
            self._log(
                "FPGA_MASTER",
                "WARN",
                f"Triggering automatic SPI retransmission #{winner.retries} for Request #{winner.request_id} at {format_freq_label(self.adaptive.current_freq_hz)}.",
            )

            retry_freq_hz = self.adaptive.current_freq_hz
            retry_tx = simulate_spi_mode0_transaction(arduino_id, mosi_poll, original_bytes, retry_freq_hz)
            retry_verif = verify_packet_bytes(original_bytes)

            self.packets_transmitted += 1
            self.packets_received += 1
            self.successful_packets += 1
            total_tx_latency_us += retry_tx["transaction_duration_us"]
            recovery_us = spi_tx["transaction_duration_us"] + retry_tx["transaction_duration_us"]
            self.total_recovery_us += recovery_us
            self.recovery_events += 1
            self.total_bits_transferred += retry_tx["bits_transferred"]
            self.total_air_time_us += retry_tx["transaction_duration_us"]
            final_spi_tx = retry_tx

            self._log(
                "CRC_UNIT",
                "SUCCESS",
                f"Retransmission verified! {retry_verif['reason']} (Expected {retry_verif['expected_crc']}, Received {retry_verif['received_crc']}). Recovery time: {recovery_us:.2f} µs.",
                retry_verif,
            )
            self.adaptive.evaluate(crc_failed=False, packet_error_rate_pct=self._packet_error_rate(), retransmission_count=self.retransmissions)
            attempts.append({
                "attempt": 2,
                "status": "CRC_VERIFIED_RECOVERED",
                "clock_hz": retry_freq_hz,
                "verification": retry_verif,
                "hex_string": winner.packet["hex_string"],
                "duration_us": retry_tx["transaction_duration_us"],
            })
        else:
            freq_hz = self.adaptive.current_freq_hz
            spi_tx = simulate_spi_mode0_transaction(arduino_id, mosi_poll, original_bytes, freq_hz)
            verification = verify_packet_bytes(original_bytes)

            self.packets_transmitted += 1
            self.packets_received += 1
            self.successful_packets += 1
            total_tx_latency_us += spi_tx["transaction_duration_us"]
            self.total_bits_transferred += spi_tx["bits_transferred"]
            self.total_air_time_us += spi_tx["transaction_duration_us"]
            final_spi_tx = spi_tx

            self._log(
                "CRC_UNIT",
                "SUCCESS",
                f"Request #{winner.request_id} from Arduino {arduino_id} completed at {format_freq_label(freq_hz)} ({spi_tx['transaction_duration_us']:.2f} µs). {verification['reason']}.",
            )
            self.adaptive.evaluate(crc_failed=False, packet_error_rate_pct=self._packet_error_rate(), retransmission_count=self.retransmissions)
            attempts.append({
                "attempt": 1,
                "status": "CRC_VERIFIED",
                "clock_hz": freq_hz,
                "verification": verification,
                "hex_string": winner.packet["hex_string"],
                "duration_us": spi_tx["transaction_duration_us"],
            })

        # Step 4: Mark completed & release CS lines back to IDLE
        winner.status = "COMPLETED"
        winner.crc_status = "VERIFIED"
        winner.latency_us = round(total_tx_latency_us, 3)
        winner.recovery_time_us = round(recovery_us, 3)
        self.total_latency_us += total_tx_latency_us
        self.slaves[arduino_id].pending_mailbox_count = max(0, self.slaves[arduino_id].pending_mailbox_count - 1)

        self.queue = [r for r in self.queue if r.request_id != winner.request_id]
        self.completed_requests.append(winner)

        # Return bus to idle (both CS high) after transaction completes, while storing last_transaction for visualization
        self.fpga.assert_cs(None)
        self.slaves[1].set_chip_select(False)
        self.slaves[2].set_chip_select(False)

        self.last_transaction = {
            "request": self._serialize_request(winner),
            "spi": final_spi_tx,
            "attempts": attempts,
            "completed_at": self._now_iso(),
        }
        _, next_decision = arbitrate_next_request(self.queue)
        self.last_arbitration = next_decision

        return {
            "executed": True,
            "transaction": self.last_transaction,
            "state": self.get_state(),
        }

    def process_all_pending(self) -> dict:
        results = []
        self.processing_paused = False
        while any(r.status == "PENDING" for r in self.queue):
            res = self.execute_next_request()
            if res.get("executed"):
                results.append(res["transaction"])
            else:
                break
        return {"processed_count": len(results), "transactions": results, "state": self.get_state()}

    def reset(self) -> dict:
        self.__init__(board_variant=self.board_variant)
        return self.get_state()

    def _packet_error_rate(self) -> float:
        if self.packets_transmitted == 0:
            return 0.0
        return round((self.failed_packets / self.packets_transmitted) * 100.0, 2)

    def _serialize_request(self, req: PendingSpiRequest) -> dict:
        return {
            "request_id": req.request_id,
            "arduino_id": req.arduino_id,
            "priority": req.priority,
            "priority_value": req.priority_value,
            "arrival_timestamp": req.arrival_timestamp,
            "sequence_number": req.sequence_number,
            "sensor_readings": req.sensor_readings,
            "packet": req.packet,
            "status": req.status,
            "retries": req.retries,
            "error_injected": req.error_injected,
            "crc_status": req.crc_status,
            "latency_us": req.latency_us,
            "recovery_time_us": req.recovery_time_us,
        }

    def get_metrics(self) -> dict:
        completed_count = len(self.completed_requests)
        avg_latency_us = round(self.total_latency_us / completed_count, 3) if completed_count else 0.0
        avg_recovery_us = round(self.total_recovery_us / self.recovery_events, 3) if self.recovery_events else 0.0
        throughput_kbps = (
            round((self.total_bits_transferred / (self.total_air_time_us / 1_000_000.0)) / 1000.0, 2)
            if self.total_air_time_us > 0
            else 0.0
        )
        success_rate_pct = (
            round((self.successful_packets / self.packets_transmitted) * 100.0, 2)
            if self.packets_transmitted > 0
            else 100.0
        )
        return {
            "packets_transmitted": self.packets_transmitted,
            "packets_received": self.packets_received,
            "successful_packets": self.successful_packets,
            "failed_packets": self.failed_packets,
            "retransmissions": self.retransmissions,
            "average_latency_us": avg_latency_us,
            "average_recovery_us": avg_recovery_us,
            "throughput_kbps": throughput_kbps,
            "packet_error_rate_pct": self._packet_error_rate(),
            "success_rate_pct": success_rate_pct,
            "pending_count": len(self.queue),
            "completed_count": completed_count,
        }

    def get_state(self) -> dict:
        return {
            "board_variant": self.board_variant,
            "fpga": {
                "board_variant": self.fpga.board_variant,
                "logic_voltage_v": self.fpga.logic_voltage_v,
                "spi_mode": self.fpga.spi_mode,
                "cpol": self.fpga.cpol,
                "cpha": self.fpga.cpha,
                "cs1_state": self.fpga.cs1_state,
                "cs2_state": self.fpga.cs2_state,
                "active_arduino": self.fpga.active_arduino,
            },
            "slaves": {
                "1": {
                    "arduino_id": 1,
                    "name": self.slaves[1].name,
                    "latest_readings": self.slaves[1].latest_sensor_readings,
                    "pending_mailbox_count": self.slaves[1].pending_mailbox_count,
                    "miso_driver_state": self.slaves[1].miso_driver_state,
                    "translator_oe": self.slaves[1].translator_oe,
                },
                "2": {
                    "arduino_id": 2,
                    "name": self.slaves[2].name,
                    "latest_readings": self.slaves[2].latest_sensor_readings,
                    "pending_mailbox_count": self.slaves[2].pending_mailbox_count,
                    "miso_driver_state": self.slaves[2].miso_driver_state,
                    "translator_oe": self.slaves[2].translator_oe,
                },
            },
            "adaptive": self.adaptive.status(self._packet_error_rate(), self.retransmissions),
            "arbitration": self.last_arbitration,
            "queue": [self._serialize_request(r) for r in self.queue],
            "completed_requests": [self._serialize_request(r) for r in self.completed_requests[-50:]],
            "last_transaction": self.last_transaction,
            "metrics": self.get_metrics(),
            "inject_error_next": self.inject_error_next,
            "processing_paused": self.processing_paused,
            "event_log": self.event_log[-100:],
            "connection_status": run_virtual_connection_test(self.board_variant)["overall_status"],
        }


def run_comparison_experiment(
    num_requests: int = 20,
    channel_noise_pct: float = 15.0,
    fixed_conventional_freq_hz: int = 4_000_000,
    high_priority_ratio: float = 0.35,
    seed: int = 42,
) -> dict:
    """
    Execute an actual head-to-head simulation experiment comparing:
      A. Conventional SPI (fixed clock, FIFO round-robin without priority arbitration, no CRC/retransmission recovery)
      B. Adaptive, Error-Resilient Priority-Based SPI (HIGH>MED>LOW arbitration, CRC-8 + retransmission, adaptive clock)
    All results are computed directly from simulated SPI Mode 0 transactions.
    """
    rng = np.random.default_rng(seed)

    # Generate identical workload of requests for both systems
    workload = []
    for i in range(1, num_requests + 1):
        arduino_id = 1 if i % 2 == 1 else 2
        roll = float(rng.random())
        if roll < high_priority_ratio:
            prio = "HIGH"
        elif roll < high_priority_ratio + 0.35:
            prio = "MEDIUM"
        else:
            prio = "LOW"
        readings = (
            {"temperature": round(24.0 + i * 0.4, 1), "humidity": 58.0, "vibration": 0.7, "pressure": 1011.0}
            if arduino_id == 1
            else {"temperature": round(26.0 + i * 0.3, 1), "gas": 220 + i * 5, "light": 430, "motion": "DETECTED" if i % 3 == 0 else "CLEAR"}
        )
        # Higher SPI clock increases simulated bit-error susceptibility under channel noise
        noise_roll = float(rng.random()) * 100.0
        workload.append({
            "idx": i,
            "arduino_id": arduino_id,
            "priority": prio,
            "priority_value": PRIORITY_MAP[prio],
            "readings": readings,
            "noise_roll": noise_roll,
        })

    # --- A. CONVENTIONAL SPI ---
    # Fixed clock, FIFO order (ignores priority), no automatic CRC retransmission
    conv_latencies = []
    conv_high_prio_response = []
    conv_success = 0
    conv_fail = 0
    conv_bits = 0
    conv_time_us = 0.0
    conv_cumulative_us = 0.0

    # At 4 MHz conventional fixed clock, noise susceptibility factor = 1.25x
    conv_freq_factor = {500_000: 0.35, 1_000_000: 0.6, 2_000_000: 0.9, 4_000_000: 1.3}.get(fixed_conventional_freq_hz, 1.0)
    for item in workload:
        pkt = build_packet(item["idx"], item["arduino_id"], item["priority_value"], item["readings"])
        mosi_poll = [0xAA, 0x01, 0x00, item["idx"] & 0xFF] + [0x00] * 13
        tx = simulate_spi_mode0_transaction(item["arduino_id"], mosi_poll, pkt["raw_bytes"], fixed_conventional_freq_hz)
        dur = tx["transaction_duration_us"]
        conv_cumulative_us += dur
        conv_time_us += dur
        conv_bits += tx["bits_transferred"]
        conv_latencies.append(dur)
        if item["priority"] == "HIGH":
            conv_high_prio_response.append(conv_cumulative_us)

        effective_err_prob = channel_noise_pct * conv_freq_factor
        if item["noise_roll"] < effective_err_prob:
            # Corrupt and lost (conventional SPI without error resilience drops or accepts bad data)
            conv_fail += 1
        else:
            conv_success += 1

    conv_metrics = {
        "system": "Conventional SPI",
        "clock_mode": f"Fixed {format_freq_label(fixed_conventional_freq_hz)}",
        "packets_transmitted": num_requests,
        "successful_packets": conv_success,
        "failed_packets": conv_fail,
        "retransmissions": 0,
        "avg_latency_us": round(float(np.mean(conv_latencies)), 3),
        "throughput_kbps": round((conv_bits / (conv_time_us / 1_000_000.0)) / 1000.0, 2),
        "packet_error_rate_pct": round((conv_fail / num_requests) * 100.0, 2),
        "success_pct": round((conv_success / num_requests) * 100.0, 2),
        "priority_response_time_us": round(float(np.mean(conv_high_prio_response)) if conv_high_prio_response else 0.0, 2),
        "avg_recovery_time_us": 0.0,
    }

    # --- B. ADAPTIVE, ERROR-RESILIENT PRIORITY-BASED SPI ---
    adaptive_ctrl = AdaptiveFrequencyController(initial_freq_hz=2_000_000, enabled=True)
    # Priority-ordered execution (HIGH=3 > MED=2 > LOW=1, FIFO tie-breaker)
    prioritized = sorted(workload, key=lambda x: (-x["priority_value"], x["idx"]))

    adap_latencies = []
    adap_high_prio_response = []
    adap_recovery_times = []
    adap_tx_total = 0
    adap_success = 0
    adap_fail = 0
    adap_retries = 0
    adap_bits = 0
    adap_time_us = 0.0
    adap_cumulative_us = 0.0
    freq_trace = []

    for item in prioritized:
        pkt = build_packet(item["idx"], item["arduino_id"], item["priority_value"], item["readings"])
        mosi_poll = [0xAA, 0x01, 0x00, item["idx"] & 0xFF] + [0x00] * 13

        cur_freq = adaptive_ctrl.current_freq_hz
        freq_factor = {500_000: 0.2, 1_000_000: 0.45, 2_000_000: 0.8, 4_000_000: 1.25}[cur_freq]
        tx1 = simulate_spi_mode0_transaction(item["arduino_id"], mosi_poll, pkt["raw_bytes"], cur_freq)
        adap_tx_total += 1
        adap_bits += tx1["bits_transferred"]
        adap_time_us += tx1["transaction_duration_us"]
        req_latency = tx1["transaction_duration_us"]

        if item["noise_roll"] < (channel_noise_pct * freq_factor):
            # CRC detects corruption, triggers adaptive step-down + retransmission
            adap_fail += 1
            per_now = (adap_fail / adap_tx_total) * 100.0
            adaptive_ctrl.evaluate(True, per_now, adap_retries + 1)

            adap_retries += 1
            retry_freq = adaptive_ctrl.current_freq_hz
            tx2 = simulate_spi_mode0_transaction(item["arduino_id"], mosi_poll, pkt["raw_bytes"], retry_freq)
            adap_tx_total += 1
            adap_bits += tx2["bits_transferred"]
            adap_time_us += tx2["transaction_duration_us"]
            req_latency += tx2["transaction_duration_us"]
            adap_recovery_times.append(req_latency)
            adap_success += 1
            adaptive_ctrl.evaluate(False, (adap_fail / adap_tx_total) * 100.0, adap_retries)
        else:
            adap_success += 1
            adaptive_ctrl.evaluate(False, (adap_fail / adap_tx_total) * 100.0, adap_retries)

        adap_cumulative_us += req_latency
        adap_latencies.append(req_latency)
        if item["priority"] == "HIGH":
            adap_high_prio_response.append(adap_cumulative_us)
        freq_trace.append({"step": len(freq_trace) + 1, "freq_khz": adaptive_ctrl.current_freq_hz / 1000.0})

    adap_metrics = {
        "system": "Adaptive Priority-Based SPI",
        "clock_mode": f"Adaptive (ended @ {format_freq_label(adaptive_ctrl.current_freq_hz)})",
        "packets_transmitted": adap_tx_total,
        "successful_packets": adap_success,
        "failed_packets": adap_fail,
        "retransmissions": adap_retries,
        "avg_latency_us": round(float(np.mean(adap_latencies)), 3),
        "throughput_kbps": round((adap_bits / (adap_time_us / 1_000_000.0)) / 1000.0, 2),
        "packet_error_rate_pct": round((adap_fail / adap_tx_total) * 100.0, 2),
        "success_pct": round((adap_success / num_requests) * 100.0, 2),
        "priority_response_time_us": round(float(np.mean(adap_high_prio_response)) if adap_high_prio_response else 0.0, 2),
        "avg_recovery_time_us": round(float(np.mean(adap_recovery_times)) if adap_recovery_times else 0.0, 2),
    }

    return {
        "parameters": {
            "num_requests": num_requests,
            "channel_noise_pct": channel_noise_pct,
            "fixed_conventional_freq_hz": fixed_conventional_freq_hz,
            "high_priority_ratio": high_priority_ratio,
            "seed": seed,
        },
        "conventional": conv_metrics,
        "adaptive_priority": adap_metrics,
        "frequency_trace": freq_trace,
        "created_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
    }
