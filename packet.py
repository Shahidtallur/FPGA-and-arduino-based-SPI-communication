"""
Documented Binary Packet Serialization, CRC-8-CCITT Error Detection, and Error Injection.

Packet Format (17 bytes total):
  Byte 0     : Start Marker (0xAA)
  Byte 1     : Protocol Version (0x01)
  Byte 2-3   : Request ID (uint16, big-endian)
  Byte 4     : Arduino ID (0x01 or 0x02)
  Byte 5     : Priority (3=HIGH, 2=MEDIUM, 1=LOW)
  Byte 6     : Payload Length (0x09 = 9 bytes)
  Bytes 7-15 : Sensor Payload (9 bytes, encoded from actual manual user inputs)
               - Arduino 1: int16 temp_x10, uint16 hum_x10, uint16 vib_x100, uint16 press_x10, uint8 flags
               - Arduino 2: int16 temp_x10, uint16 gas_ppm, uint16 light_lux, uint8 motion(0/1), uint16 reserved
  Byte 16    : CRC-8-CCITT (poly 0x07) computed over Bytes 0..15
"""

from __future__ import annotations
import struct
from typing import Dict, Tuple

START_MARKER = 0xAA
PROTOCOL_VERSION = 0x01
PAYLOAD_LENGTH = 9


def compute_crc8(data: bytes, poly: int = 0x07, init: int = 0x00) -> int:
    crc = init
    for byte in data:
        crc ^= byte
        for _ in range(8):
            if crc & 0x80:
                crc = ((crc << 1) ^ poly) & 0xFF
            else:
                crc = (crc << 1) & 0xFF
    return crc


def encode_sensor_payload(arduino_id: int, readings: Dict[str, float | str | bool]) -> bytes:
    if arduino_id == 1:
        temp_x10 = int(round(float(readings.get("temperature", 0.0)) * 10))
        hum_x10 = int(round(float(readings.get("humidity", 0.0)) * 10))
        vib_x100 = int(round(float(readings.get("vibration", 0.0)) * 100))
        press_x10 = int(round(float(readings.get("pressure", 0.0)) * 10))
        flags = 0x01
        return struct.pack(">hHHHB", temp_x10, hum_x10, vib_x100, press_x10, flags)
    else:
        temp_x10 = int(round(float(readings.get("temperature", 0.0)) * 10))
        gas_ppm = int(round(float(readings.get("gas", 0.0))))
        light_lux = int(round(float(readings.get("light", 0.0))))
        raw_motion = readings.get("motion", "CLEAR")
        if isinstance(raw_motion, bool):
            motion_bit = 1 if raw_motion else 0
        elif isinstance(raw_motion, (int, float)):
            motion_bit = 1 if raw_motion > 0 else 0
        else:
            motion_bit = 1 if str(raw_motion).strip().upper() in {"DETECTED", "1", "TRUE", "YES"} else 0
        return struct.pack(">hHHBH", temp_x10, gas_ppm, light_lux, motion_bit, 0x0000)


def decode_sensor_payload(arduino_id: int, payload: bytes) -> Dict[str, float | str]:
    if len(payload) != PAYLOAD_LENGTH:
        raise ValueError(f"Expected {PAYLOAD_LENGTH} payload bytes, got {len(payload)}")
    if arduino_id == 1:
        temp_x10, hum_x10, vib_x100, press_x10, _ = struct.unpack(">hHHHB", payload)
        return {
            "temperature": round(temp_x10 / 10.0, 1),
            "humidity": round(hum_x10 / 10.0, 1),
            "vibration": round(vib_x100 / 100.0, 2),
            "pressure": round(press_x10 / 10.0, 1),
        }
    else:
        temp_x10, gas_ppm, light_lux, motion_bit, _ = struct.unpack(">hHHBH", payload)
        return {
            "temperature": round(temp_x10 / 10.0, 1),
            "gas": float(gas_ppm),
            "light": float(light_lux),
            "motion": "DETECTED" if motion_bit == 1 else "CLEAR",
        }


def build_packet(
    request_id: int,
    arduino_id: int,
    priority_val: int,
    readings: Dict[str, float | str | bool],
) -> dict:
    payload = encode_sensor_payload(arduino_id, readings)
    header = struct.pack(
        ">BBHBBB",
        START_MARKER,
        PROTOCOL_VERSION,
        request_id & 0xFFFF,
        arduino_id & 0xFF,
        priority_val & 0xFF,
        PAYLOAD_LENGTH,
    )
    frame_without_crc = header + payload
    crc = compute_crc8(frame_without_crc)
    full_frame = frame_without_crc + bytes([crc])
    return {
        "start_marker": f"0x{START_MARKER:02X}",
        "protocol_version": f"0x{PROTOCOL_VERSION:02X}",
        "request_id": request_id,
        "arduino_id": arduino_id,
        "priority_value": priority_val,
        "payload_length": PAYLOAD_LENGTH,
        "total_length": len(full_frame),
        "crc_hex": f"0x{crc:02X}",
        "crc_int": crc,
        "raw_bytes": list(full_frame),
        "hex_string": " ".join(f"{b:02X}" for b in full_frame),
    }


def corrupt_packet_bytes(raw_bytes: list[int], byte_index: int = 8, bit_mask: int = 0x24) -> Tuple[list[int], dict]:
    corrupted = list(raw_bytes)
    idx = max(0, min(len(corrupted) - 2, byte_index))  # Corrupt payload byte so CRC mismatch is guaranteed
    original_byte = corrupted[idx]
    corrupted[idx] = original_byte ^ bit_mask
    return corrupted, {
        "corrupted_byte_index": idx,
        "original_byte_hex": f"0x{original_byte:02X}",
        "corrupted_byte_hex": f"0x{corrupted[idx]:02X}",
        "bit_mask_hex": f"0x{bit_mask:02X}",
    }


def verify_packet_bytes(raw_bytes: list[int]) -> dict:
    if len(raw_bytes) != 17:
        return {"valid": False, "reason": f"Invalid packet length {len(raw_bytes)}"}
    frame = bytes(raw_bytes)
    start, ver, req_id, arduino_id, prio, plen = struct.unpack(">BBHBBB", frame[:7])
    payload = frame[7:16]
    rx_crc = frame[16]
    calc_crc = compute_crc8(frame[:16])

    if start != START_MARKER:
        return {
            "valid": False,
            "reason": f"Start marker mismatch (got 0x{start:02X}, expected 0xAA)",
            "expected_crc": f"0x{calc_crc:02X}",
            "received_crc": f"0x{rx_crc:02X}",
        }
    if rx_crc != calc_crc:
        return {
            "valid": False,
            "reason": f"CRC-8 mismatch: computed 0x{calc_crc:02X} != received 0x{rx_crc:02X}",
            "expected_crc": f"0x{calc_crc:02X}",
            "received_crc": f"0x{rx_crc:02X}",
        }
    decoded = decode_sensor_payload(arduino_id, payload)
    return {
        "valid": True,
        "reason": "CRC-8 verified",
        "expected_crc": f"0x{calc_crc:02X}",
        "received_crc": f"0x{rx_crc:02X}",
        "request_id": req_id,
        "arduino_id": arduino_id,
        "priority_value": prio,
        "decoded_readings": decoded,
    }
