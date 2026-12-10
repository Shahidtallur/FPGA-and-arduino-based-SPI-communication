"""
Priority Queue Arbitration & Adaptive SPI Frequency Controller.
"""

from __future__ import annotations
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

PRIORITY_MAP: Dict[str, int] = {
    "HIGH": 3,
    "MEDIUM": 2,
    "LOW": 1,
}

AVAILABLE_FREQUENCIES_HZ: List[int] = [500_000, 1_000_000, 2_000_000, 4_000_000]


def format_freq_label(freq_hz: int) -> str:
    if freq_hz >= 1_000_000:
        mhz = freq_hz / 1_000_000
        return f"{int(mhz) if mhz.is_integer() else mhz} MHz"
    return f"{freq_hz // 1000} kHz"


@dataclass
class PendingSpiRequest:
    request_id: int
    arduino_id: int
    priority: str
    priority_value: int
    arrival_timestamp: str
    arrival_epoch: float
    sequence_number: int
    sensor_readings: dict
    packet: dict
    status: str = "PENDING"  # PENDING | LOCKED | RETRANSMITTING | COMPLETED | FAILED
    retries: int = 0
    error_injected: bool = False
    crc_status: str = "PENDING"
    latency_us: float = 0.0
    recovery_time_us: float = 0.0


def arbitrate_next_request(pending_requests: List[PendingSpiRequest]) -> Tuple[Optional[PendingSpiRequest], dict]:
    """
    Deterministic priority arbitration:
    1. Read all PENDING requests.
    2. Compare numeric priority values (HIGH=3 > MEDIUM=2 > LOW=1).
    3. Tie-breaker: lowest arrival sequence_number (FIFO).
    """
    candidates = [r for r in pending_requests if r.status == "PENDING"]
    if not candidates:
        return None, {
            "selected_request_id": None,
            "selected_arduino": None,
            "arduino1_priority": None,
            "arduino2_priority": None,
            "comparison": "No pending requests in queue",
            "reason": "Idle — waiting for manual sensor request submission.",
            "next_pending_request_id": None,
        }

    # Sort by (-priority_value, sequence_number)
    ordered = sorted(candidates, key=lambda r: (-r.priority_value, r.sequence_number))
    winner = ordered[0]
    next_up = ordered[1] if len(ordered) > 1 else None

    a1_reqs = [r for r in candidates if r.arduino_id == 1]
    a2_reqs = [r for r in candidates if r.arduino_id == 2]
    a1_top = sorted(a1_reqs, key=lambda r: (-r.priority_value, r.sequence_number))[0] if a1_reqs else None
    a2_top = sorted(a2_reqs, key=lambda r: (-r.priority_value, r.sequence_number))[0] if a2_reqs else None

    if a1_top and a2_top:
        if a1_top.priority_value != a2_top.priority_value:
            hi, lo = (a1_top, a2_top) if a1_top.priority_value > a2_top.priority_value else (a2_top, a1_top)
            comparison = f"{hi.priority_value} > {lo.priority_value}"
            reason = f"Highest pending priority (Arduino {winner.arduino_id} = {winner.priority} [{winner.priority_value}])"
        else:
            comparison = f"{a1_top.priority_value} == {a2_top.priority_value} (seq #{a1_top.sequence_number} vs #{a2_top.sequence_number})"
            reason = f"Equal priority ({winner.priority}); FIFO arrival sequence #{winner.sequence_number} selected first."
    else:
        comparison = f"Single active source: Arduino {winner.arduino_id} ({winner.priority} = {winner.priority_value})"
        reason = f"Only pending request source is Arduino {winner.arduino_id}."

    decision_panel = {
        "selected_request_id": winner.request_id,
        "selected_arduino": winner.arduino_id,
        "selected_priority": winner.priority,
        "selected_priority_value": winner.priority_value,
        "arduino1_priority": f"{a1_top.priority} ({a1_top.priority_value})" if a1_top else "None pending",
        "arduino2_priority": f"{a2_top.priority} ({a2_top.priority_value})" if a2_top else "None pending",
        "comparison": comparison,
        "reason": reason,
        "next_pending_request_id": next_up.request_id if next_up else None,
        "next_pending_arduino": next_up.arduino_id if next_up else None,
    }
    return winner, decision_panel


class AdaptiveFrequencyController:
    """
    Configurable adaptive SPI frequency engine (500 kHz, 1 MHz, 2 MHz, 4 MHz).
    Steps down clock frequency when error rate rises or CRC failure occurs;
    gradually steps back up after consecutive clean transactions.
    """

    def __init__(self, initial_freq_hz: int = 2_000_000, enabled: bool = True) -> None:
        self.enabled = enabled
        self.current_freq_hz = initial_freq_hz if initial_freq_hz in AVAILABLE_FREQUENCIES_HZ else 2_000_000
        self.previous_freq_hz = self.current_freq_hz
        self.clean_streak = 0
        self.last_decision = "INITIALIZED"
        self.last_reason = f"Configured starting SPI clock at {format_freq_label(self.current_freq_hz)} (simulation parameter)."

    def set_manual_frequency(self, freq_hz: int) -> None:
        if freq_hz not in AVAILABLE_FREQUENCIES_HZ:
            raise ValueError(f"Unsupported SPI frequency {freq_hz}. Allowed: {AVAILABLE_FREQUENCIES_HZ}")
        self.previous_freq_hz = self.current_freq_hz
        self.current_freq_hz = freq_hz
        self.last_decision = "MANUAL_OVERRIDE"
        self.last_reason = f"Manual SPI frequency set to {format_freq_label(freq_hz)}."

    def evaluate(self, crc_failed: bool, packet_error_rate_pct: float, retransmission_count: int) -> dict:
        if not self.enabled:
            self.last_decision = "ADAPTIVE_DISABLED"
            self.last_reason = f"Adaptive mode disabled; holding configured frequency {format_freq_label(self.current_freq_hz)}."
            return self.status(packet_error_rate_pct, retransmission_count)

        idx = AVAILABLE_FREQUENCIES_HZ.index(self.current_freq_hz)
        if crc_failed or packet_error_rate_pct >= 15.0:
            self.clean_streak = 0
            if idx > 0:
                self.previous_freq_hz = self.current_freq_hz
                self.current_freq_hz = AVAILABLE_FREQUENCIES_HZ[idx - 1]
                self.last_decision = "STEP_DOWN"
                self.last_reason = (
                    f"CRC failure / elevated PER ({packet_error_rate_pct:.1f}%) detected; stepped down "
                    f"{format_freq_label(self.previous_freq_hz)} -> {format_freq_label(self.current_freq_hz)} to improve simulated timing margin."
                )
            else:
                self.last_decision = "HOLD_MIN"
                self.last_reason = f"Error detected but already at minimum configured frequency ({format_freq_label(self.current_freq_hz)})."
        else:
            self.clean_streak += 1
            if self.clean_streak >= 3 and idx < len(AVAILABLE_FREQUENCIES_HZ) - 1 and packet_error_rate_pct < 10.0:
                self.clean_streak = 0
                self.previous_freq_hz = self.current_freq_hz
                self.current_freq_hz = AVAILABLE_FREQUENCIES_HZ[idx + 1]
                self.last_decision = "STEP_UP"
                self.last_reason = (
                    f"3 consecutive clean SPI transactions (PER {packet_error_rate_pct:.1f}%); stepped up "
                    f"{format_freq_label(self.previous_freq_hz)} -> {format_freq_label(self.current_freq_hz)}."
                )
            else:
                self.last_decision = "HOLD_STABLE"
                self.last_reason = (
                    f"Holding {format_freq_label(self.current_freq_hz)} "
                    f"(clean streak {self.clean_streak}/3, PER {packet_error_rate_pct:.1f}%)."
                )
        return self.status(packet_error_rate_pct, retransmission_count)

    def status(self, error_rate_pct: float = 0.0, retransmissions: int = 0) -> dict:
        return {
            "adaptive_enabled": self.enabled,
            "current_freq_hz": self.current_freq_hz,
            "current_freq_label": format_freq_label(self.current_freq_hz),
            "previous_freq_hz": self.previous_freq_hz,
            "previous_freq_label": format_freq_label(self.previous_freq_hz),
            "error_rate_pct": round(error_rate_pct, 2),
            "retransmission_count": retransmissions,
            "clean_streak": self.clean_streak,
            "decision": self.last_decision,
            "reason": self.last_reason,
            "disclaimer": "Configured simulation clock parameters; actual physical maximum clock depends on jumper capacitance, level-translator propagation delay, and ATmega328P SPI slave clock limits (<= f_osc/4 = 4 MHz).",
        }
