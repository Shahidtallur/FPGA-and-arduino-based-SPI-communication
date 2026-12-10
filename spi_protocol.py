"""
Cycle-Accurate SPI Mode 0 (CPOL=0, CPHA=0) Bit-Level Transaction Simulator.
- MSB first, 8-bit transfer units
- FPGA Master generates SCLK, MOSI, and mutually exclusive active-low CS1 / CS2
- Selected Arduino Slave drives MISO via tri-state level translator
"""

from __future__ import annotations
from typing import List


def simulate_spi_mode0_transaction(
    arduino_id: int,
    tx_mosi_bytes: List[int],
    rx_miso_bytes: List[int],
    clock_hz: int,
) -> dict:
    """
    Simulate full-duplex SPI Mode 0 byte-by-byte and bit-by-bit transfers.
    Returns timing metrics plus waveform sample arrays for visualization.
    """
    assert arduino_id in (1, 2), "Arduino ID must be 1 or 2"
    n_bytes = max(len(tx_mosi_bytes), len(rx_miso_bytes))
    mosi_padded = tx_mosi_bytes + [0x00] * (n_bytes - len(tx_mosi_bytes))
    miso_padded = rx_miso_bytes + [0x00] * (n_bytes - len(rx_miso_bytes))

    cs1_level = 0 if arduino_id == 1 else 1
    cs2_level = 0 if arduino_id == 2 else 1

    # Capture detailed bit waveform for first 4 bytes (32 bits) + full byte summary
    waveform_samples = []
    byte_transfers = []

    # Initial idle state before CS drops (CPOL=0 -> SCLK=0, CS1=1, CS2=1)
    waveform_samples.append({
        "step": 0,
        "phase": "IDLE",
        "sclk": 0,
        "mosi": 0,
        "miso": 0,
        "cs1": 1,
        "cs2": 1,
        "byte_idx": -1,
        "bit_idx": -1,
    })

    step_idx = 1
    for b_idx in range(n_bytes):
        tx_b = mosi_padded[b_idx] & 0xFF
        rx_b = miso_padded[b_idx] & 0xFF
        tx_bits = [(tx_b >> (7 - bit)) & 1 for bit in range(8)]
        rx_bits = [(rx_b >> (7 - bit)) & 1 for bit in range(8)]

        byte_transfers.append({
            "byte_index": b_idx,
            "mosi_hex": f"0x{tx_b:02X}",
            "miso_hex": f"0x{rx_b:02X}",
            "mosi_bits": "".join(str(b) for b in tx_bits),
            "miso_bits": "".join(str(b) for b in rx_bits),
        })

        # Keep full bit-level waveform compact (first 4 bytes = 64 half-clock transitions, or all if <= 6 bytes)
        if b_idx < 4 or b_idx == n_bytes - 1:
            for bit in range(8):
                # Mode 0 CPHA=0: data valid on leading rising edge (sample), shifted on trailing falling edge
                waveform_samples.append({
                    "step": step_idx,
                    "phase": "SAMPLE_RISING",
                    "sclk": 1,
                    "mosi": tx_bits[bit],
                    "miso": rx_bits[bit],
                    "cs1": cs1_level,
                    "cs2": cs2_level,
                    "byte_idx": b_idx,
                    "bit_idx": 7 - bit,
                })
                step_idx += 1
                waveform_samples.append({
                    "step": step_idx,
                    "phase": "SHIFT_FALLING",
                    "sclk": 0,
                    "mosi": tx_bits[bit],
                    "miso": rx_bits[bit],
                    "cs1": cs1_level,
                    "cs2": cs2_level,
                    "byte_idx": b_idx,
                    "bit_idx": 7 - bit,
                })
                step_idx += 1

    # Return to idle (both CS high, SCLK=0)
    waveform_samples.append({
        "step": step_idx,
        "phase": "IDLE_END",
        "sclk": 0,
        "mosi": 0,
        "miso": 0,
        "cs1": 1,
        "cs2": 1,
        "byte_idx": -1,
        "bit_idx": -1,
    })

    total_bits = n_bytes * 8
    # Realistic SPI Mode 0 timing: CS setup + bit periods + inter-byte gap (2 SCLK cycles per byte) + CS hold
    effective_cycles = total_bits + (n_bytes * 2) + 4
    duration_us = round((effective_cycles / clock_hz) * 1_000_000.0, 3)

    return {
        "spi_mode": 0,
        "cpol": 0,
        "cpha": 0,
        "bit_order": "MSB_FIRST",
        "transfer_unit_bits": 8,
        "clock_hz": clock_hz,
        "active_arduino": arduino_id,
        "cs1_state": "LOW" if cs1_level == 0 else "HIGH",
        "cs2_state": "LOW" if cs2_level == 0 else "HIGH",
        "miso_owner": f"Arduino {arduino_id} (Level Translator {arduino_id} OE=1)",
        "unselected_miso_state": f"Arduino {2 if arduino_id == 1 else 1} Hi-Z (OE=0)",
        "bytes_transferred": n_bytes,
        "bits_transferred": total_bits,
        "transaction_duration_us": duration_us,
        "byte_transfers": byte_transfers,
        "waveform_samples": waveform_samples,
    }
