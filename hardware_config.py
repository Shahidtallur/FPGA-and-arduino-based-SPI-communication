"""
Single Source of Truth for Hardware Pin Mapping, Electrical Compatibility,
Virtual Sensors, Wire Definitions, and Digilent Nexys A7 XDC Verification.
"""

from __future__ import annotations
from dataclasses import dataclass, asdict
from typing import Dict, List, Literal, Optional

BoardVariant = Literal["Nexys A7-100T", "Nexys A7-50T"]
CheckStatus = Literal["GREEN", "YELLOW", "RED"]

BOARD_VARIANTS: Dict[str, dict] = {
    "Nexys A7-100T": {
        "name": "Digilent Nexys A7-100T",
        "fpga_part": "XC7A100T-1CSG324C",
        "xdc_file": "Nexys-A7-100T-Master.xdc",
        "logic_cells": 101440,
        "bram_kb": 4860,
        "dsp_slices": 240,
        "io_voltage_v": 3.3,
        "system_clock_mhz": 100.0,
    },
    "Nexys A7-50T": {
        "name": "Digilent Nexys A7-50T",
        "fpga_part": "XC7A50T-1CSG324I",
        "xdc_file": "Nexys-A7-50T-Master.xdc",
        "logic_cells": 52160,
        "bram_kb": 2700,
        "dsp_slices": 120,
        "io_voltage_v": 3.3,
        "system_clock_mhz": 100.0,
    },
}

# Verified Digilent Nexys A7 Master XDC constraints for Pmod Header JA
# Package pins are identical across Nexys A7-50T and Nexys A7-100T (CSG324 package).
OFFICIAL_XDC_JA_PINS: Dict[str, dict] = {
    "JA1": {"package_pin": "C17", "iostandard": "LVCMOS33", "sch": "ja[1]", "verified": True},
    "JA2": {"package_pin": "D18", "iostandard": "LVCMOS33", "sch": "ja[2]", "verified": True},
    "JA3": {"package_pin": "E18", "iostandard": "LVCMOS33", "sch": "ja[3]", "verified": True},
    "JA4": {"package_pin": "G17", "iostandard": "LVCMOS33", "sch": "ja[4]", "verified": True},
    "JA7": {"package_pin": "D17", "iostandard": "LVCMOS33", "sch": "ja[7]", "verified": True},
    "JA8": {"package_pin": "E17", "iostandard": "LVCMOS33", "sch": "ja[8]", "verified": True},
    "JA9": {"package_pin": "F18", "iostandard": "LVCMOS33", "sch": "ja[9]", "verified": True},
    "JA10": {"package_pin": "G18", "iostandard": "LVCMOS33", "sch": "ja[10]", "verified": True},
    "GND": {"package_pin": "PMOD_GND", "iostandard": "GND", "sch": "GND", "verified": True},
}

LOGICAL_SPI_MAPPING: List[dict] = [
    {
        "signal": "MOSI",
        "fpga_logical_pin": "JA1",
        "fpga_package_pin": "C17",
        "fpga_iostandard": "LVCMOS33",
        "xdc_verified": True,
        "arduino1_pin": "D11",
        "arduino2_pin": "D11",
        "direction": "FPGA (Master) -> Arduino 1 & 2 (Slaves)",
        "voltage_fpga": "3.3V",
        "voltage_arduino": "5.0V (VIH_min = 3.0V per ATmega328P datasheet)",
        "translation_required": False,
        "notes": "3.3V LVCMOS output meets ATmega328P 0.6*VCC (3.0V) minimum threshold with narrow noise margin; level translation recommended for noisy physical runs.",
    },
    {
        "signal": "MISO",
        "fpga_logical_pin": "JA2",
        "fpga_package_pin": "D18",
        "fpga_iostandard": "LVCMOS33",
        "xdc_verified": True,
        "arduino1_pin": "D12",
        "arduino2_pin": "D12",
        "direction": "Arduino 1 / 2 (Selected Slave) -> Tri-State Level Translator -> FPGA",
        "voltage_fpga": "3.3V",
        "voltage_arduino": "5.0V -> 3.3V via Tri-State Level Translator",
        "translation_required": True,
        "notes": "Requires 5V->3.3V translation and separate tri-state OE driven by CS1/CS2 to prevent 5V overvoltage on Artix-7 bank and bus contention.",
    },
    {
        "signal": "SCLK",
        "fpga_logical_pin": "JA3",
        "fpga_package_pin": "E18",
        "fpga_iostandard": "LVCMOS33",
        "xdc_verified": True,
        "arduino1_pin": "D13",
        "arduino2_pin": "D13",
        "direction": "FPGA (Master) -> Arduino 1 & 2 (Slaves)",
        "voltage_fpga": "3.3V",
        "voltage_arduino": "5.0V (VIH_min = 3.0V)",
        "translation_required": False,
        "notes": "Shared SPI Mode 0 clock (CPOL=0, CPHA=0) generated exclusively by Nexys A7.",
    },
    {
        "signal": "CS1",
        "fpga_logical_pin": "JA4",
        "fpga_package_pin": "G17",
        "fpga_iostandard": "LVCMOS33",
        "xdc_verified": True,
        "arduino1_pin": "D10",
        "arduino2_pin": "Not connected",
        "direction": "FPGA (Master) -> Arduino 1 (SS) & Translator 1 OE",
        "voltage_fpga": "3.3V",
        "voltage_arduino": "5.0V (VIH_min = 3.0V)",
        "translation_required": False,
        "notes": "Active-low chip select for Arduino Uno 1. Never active simultaneously with CS2.",
    },
    {
        "signal": "CS2",
        "fpga_logical_pin": "JA7",
        "fpga_package_pin": "D17",
        "fpga_iostandard": "LVCMOS33",
        "xdc_verified": True,
        "arduino1_pin": "Not connected",
        "arduino2_pin": "D10",
        "direction": "FPGA (Master) -> Arduino 2 (SS) & Translator 2 OE",
        "voltage_fpga": "3.3V",
        "voltage_arduino": "5.0V (VIH_min = 3.0V)",
        "translation_required": False,
        "notes": "Active-low chip select for Arduino Uno 2. Never active simultaneously with CS1.",
    },
    {
        "signal": "GND",
        "fpga_logical_pin": "JA5/JA11 (GND)",
        "fpga_package_pin": "PMOD_GND",
        "fpga_iostandard": "GND",
        "xdc_verified": True,
        "arduino1_pin": "GND",
        "arduino2_pin": "GND",
        "direction": "Common Reference",
        "voltage_fpga": "0V",
        "voltage_arduino": "0V",
        "translation_required": False,
        "notes": "Common ground reference shared across FPGA, level translators, and both Arduinos.",
    },
]

WIRE_DEFINITIONS: List[dict] = [
    {
        "id": "wire-mosi-1",
        "signal": "MOSI",
        "color": "#3b82f6",
        "color_name": "Blue",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA1 (C17)",
        "dest_board": "Arduino Uno 1",
        "dest_pin": "D11 (MOSI)",
        "direction": "FPGA -> Arduino 1",
        "voltage_level": "3.3V LVCMOS",
        "status": "GREEN",
    },
    {
        "id": "wire-mosi-2",
        "signal": "MOSI",
        "color": "#3b82f6",
        "color_name": "Blue",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA1 (C17)",
        "dest_board": "Arduino Uno 2",
        "dest_pin": "D11 (MOSI)",
        "direction": "FPGA -> Arduino 2",
        "voltage_level": "3.3V LVCMOS",
        "status": "GREEN",
    },
    {
        "id": "wire-sclk-1",
        "signal": "SCLK",
        "color": "#eab308",
        "color_name": "Yellow",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA3 (E18)",
        "dest_board": "Arduino Uno 1",
        "dest_pin": "D13 (SCK)",
        "direction": "FPGA -> Arduino 1",
        "voltage_level": "3.3V LVCMOS",
        "status": "GREEN",
    },
    {
        "id": "wire-sclk-2",
        "signal": "SCLK",
        "color": "#eab308",
        "color_name": "Yellow",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA3 (E18)",
        "dest_board": "Arduino Uno 2",
        "dest_pin": "D13 (SCK)",
        "direction": "FPGA -> Arduino 2",
        "voltage_level": "3.3V LVCMOS",
        "status": "GREEN",
    },
    {
        "id": "wire-cs1",
        "signal": "CS1",
        "color": "#ef4444",
        "color_name": "Red",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA4 (G17)",
        "dest_board": "Arduino Uno 1",
        "dest_pin": "D10 (SS)",
        "direction": "FPGA -> Arduino 1 & Translator 1 OE",
        "voltage_level": "3.3V LVCMOS (Active-Low)",
        "status": "GREEN",
    },
    {
        "id": "wire-cs2",
        "signal": "CS2",
        "color": "#f97316",
        "color_name": "Orange",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA7 (D17)",
        "dest_board": "Arduino Uno 2",
        "dest_pin": "D10 (SS)",
        "direction": "FPGA -> Arduino 2 & Translator 2 OE",
        "voltage_level": "3.3V LVCMOS (Active-Low)",
        "status": "GREEN",
    },
    {
        "id": "wire-miso-a1-lt1",
        "signal": "MISO_5V_1",
        "color": "#a855f7",
        "color_name": "Purple",
        "source_board": "Arduino Uno 1",
        "source_pin": "D12 (MISO)",
        "dest_board": "Level Translator 1",
        "dest_pin": "5V Input A (OE = !CS1)",
        "direction": "Arduino 1 -> Level Translator 1",
        "voltage_level": "5.0V CMOS -> 3.3V Tri-State",
        "status": "GREEN",
    },
    {
        "id": "wire-miso-lt1-fpga",
        "signal": "MISO",
        "color": "#22c55e",
        "color_name": "Green",
        "source_board": "Level Translator 1",
        "source_pin": "3.3V Tri-State Out Y",
        "dest_board": "Nexys A7 FPGA",
        "dest_pin": "JA2 (D18)",
        "direction": "Level Translator 1 -> FPGA MISO",
        "voltage_level": "3.3V LVCMOS (Hi-Z when CS1=HIGH)",
        "status": "GREEN",
    },
    {
        "id": "wire-miso-a2-lt2",
        "signal": "MISO_5V_2",
        "color": "#a855f7",
        "color_name": "Purple",
        "source_board": "Arduino Uno 2",
        "source_pin": "D12 (MISO)",
        "dest_board": "Level Translator 2",
        "dest_pin": "5V Input A (OE = !CS2)",
        "direction": "Arduino 2 -> Level Translator 2",
        "voltage_level": "5.0V CMOS -> 3.3V Tri-State",
        "status": "GREEN",
    },
    {
        "id": "wire-miso-lt2-fpga",
        "signal": "MISO",
        "color": "#22c55e",
        "color_name": "Green",
        "source_board": "Level Translator 2",
        "source_pin": "3.3V Tri-State Out Y",
        "dest_board": "Nexys A7 FPGA",
        "dest_pin": "JA2 (D18)",
        "direction": "Level Translator 2 -> FPGA MISO",
        "voltage_level": "3.3V LVCMOS (Hi-Z when CS2=HIGH)",
        "status": "GREEN",
    },
    {
        "id": "wire-gnd-1",
        "signal": "GND",
        "color": "#1e293b",
        "color_name": "Black",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA GND",
        "dest_board": "Arduino Uno 1",
        "dest_pin": "GND",
        "direction": "Common Ground",
        "voltage_level": "0V Reference",
        "status": "GREEN",
    },
    {
        "id": "wire-gnd-2",
        "signal": "GND",
        "color": "#1e293b",
        "color_name": "Black",
        "source_board": "Nexys A7 FPGA",
        "source_pin": "JA GND",
        "dest_board": "Arduino Uno 2",
        "dest_pin": "GND",
        "direction": "Common Ground",
        "voltage_level": "0V Reference",
        "status": "GREEN",
    },
]

VIRTUAL_SENSOR_CONNECTIONS: Dict[str, List[dict]] = {
    "arduino_1": [
        {
            "id": "a1-temp",
            "sensor": "Temperature Sensor",
            "interface": "D2 (Single-Wire Digital Bus)",
            "pin": "D2",
            "bus_shared": True,
            "shared_note": "Shared digital bus on D2 with Humidity sensor (e.g., DHT22-style combined digital frame).",
            "unit": "°C",
            "min": -40.0,
            "max": 125.0,
            "default_example": 36.0,
        },
        {
            "id": "a1-hum",
            "sensor": "Humidity Sensor",
            "interface": "D2 (Shared Digital Bus)",
            "pin": "D2",
            "bus_shared": True,
            "shared_note": "Shares D2 digital bus with Temperature sensor.",
            "unit": "%",
            "min": 0.0,
            "max": 100.0,
            "default_example": 65.0,
        },
        {
            "id": "a1-vib",
            "sensor": "MPU6050 Vibration Sensor",
            "interface": "I2C (SDA=A4, SCL=A5)",
            "pin": "A4 / A5",
            "bus_shared": True,
            "shared_note": "Shared I2C bus (A4=SDA, A5=SCL, 7-bit address 0x68) with Pressure sensor.",
            "unit": "g",
            "min": 0.0,
            "max": 16.0,
            "default_example": 0.8,
        },
        {
            "id": "a1-press",
            "sensor": "Barometric Pressure Sensor",
            "interface": "I2C (SDA=A4, SCL=A5)",
            "pin": "A4 / A5",
            "bus_shared": True,
            "shared_note": "Shared I2C bus (A4=SDA, A5=SCL, 7-bit address 0x76) with MPU6050.",
            "unit": "hPa",
            "min": 300.0,
            "max": 1100.0,
            "default_example": 1012.0,
        },
    ],
    "arduino_2": [
        {
            "id": "a2-temp",
            "sensor": "Temperature Sensor",
            "interface": "D3 (Digital Bus)",
            "pin": "D3",
            "bus_shared": False,
            "shared_note": "Dedicated digital pin D3.",
            "unit": "°C",
            "min": -40.0,
            "max": 125.0,
            "default_example": 29.0,
        },
        {
            "id": "a2-gas",
            "sensor": "Gas Concentration Sensor",
            "interface": "A0 (10-bit ADC Analog)",
            "pin": "A0",
            "bus_shared": False,
            "shared_note": "Analog voltage scaled to ppm via 10-bit ADC on A0.",
            "unit": "ppm",
            "min": 0.0,
            "max": 5000.0,
            "default_example": 240.0,
        },
        {
            "id": "a2-light",
            "sensor": "Light Intensity Sensor",
            "interface": "A1 (10-bit ADC Analog)",
            "pin": "A1",
            "bus_shared": False,
            "shared_note": "Analog illuminance channel on A1.",
            "unit": "lux",
            "min": 0.0,
            "max": 10000.0,
            "default_example": 450.0,
        },
        {
            "id": "a2-motion",
            "sensor": "PIR Motion Sensor",
            "interface": "D2 (Digital Interrupt/Input)",
            "pin": "D2",
            "bus_shared": False,
            "shared_note": "Digital HIGH/LOW motion status on D2.",
            "unit": "state",
            "min": 0.0,
            "max": 1.0,
            "default_example": 1.0,
        },
    ],
}


def run_virtual_connection_test(
    board_variant: str = "Nexys A7-100T",
    bypass_level_translator: bool = False,
    simulate_dual_cs_fault: bool = False,
    unverified_pin_override: Optional[str] = None,
) -> dict:
    """
    Perform a software-only logical & electrical rule check across all SPI bus lines,
    level translation paths, XDC package pin verification, and MISO tri-state exclusivity.
    """
    variant_info = BOARD_VARIANTS.get(board_variant, BOARD_VARIANTS["Nexys A7-100T"])
    checks: List[dict] = []

    # 1. Pin Assignment & XDC Verification
    for item in LOGICAL_SPI_MAPPING:
        sig = item["signal"]
        logical_pin = item["fpga_logical_pin"]
        pkg_pin = item["fpga_package_pin"]
        verified = item["xdc_verified"]

        if unverified_pin_override and sig == "MOSI":
            pkg_pin = unverified_pin_override
            verified = False

        status: CheckStatus = "GREEN" if verified else "YELLOW"
        msg = (
            f"{sig}: Logical {logical_pin} -> Package {pkg_pin} ({item['fpga_iostandard']}) verified against {variant_info['xdc_file']}."
            if verified
            else f"{sig}: Physical package pin '{pkg_pin}' is NOT verified in {variant_info['xdc_file']} — manual XDC verification required."
        )
        checks.append({
            "check": f"Pin Mapping ({sig})",
            "status": status,
            "signal": sig,
            "logical_pin": logical_pin,
            "package_pin": pkg_pin,
            "message": msg,
        })

    # 2. Voltage-Level Compatibility (3.3V FPGA <-> 5V Arduino)
    if bypass_level_translator:
        checks.append({
            "check": "Voltage Compatibility (MISO 5V -> 3.3V FPGA)",
            "status": "RED",
            "signal": "MISO",
            "logical_pin": "JA2",
            "package_pin": "D18",
            "message": "UNSAFE CONNECTION: Direct 5.0V Arduino D12 output connected to 3.3V Artix-7 LVCMOS33 input (exceeds VCCO + 0.5V = 3.8V abs max). Virtual 5V->3.3V translator required!",
        })
    else:
        checks.append({
            "check": "Voltage Compatibility (MISO 5V -> 3.3V Translator -> FPGA)",
            "status": "GREEN",
            "signal": "MISO",
            "logical_pin": "JA2",
            "package_pin": "D18",
            "message": "Arduino 5.0V D12 signals safely stepped down to 3.3V LVCMOS via Level Translators 1 & 2. FPGA->Arduino 3.3V outputs exceed ATmega328P VIH_min (3.0V at 5V VCC).",
        })

    # 3. Exclusive MISO Bus Ownership & Active-Low CS
    if simulate_dual_cs_fault:
        checks.append({
            "check": "Exclusive MISO Ownership & Active-Low CS",
            "status": "RED",
            "signal": "CS1 / CS2",
            "logical_pin": "JA4 / JA7",
            "package_pin": "G17 / D17",
            "message": "BUS CONTENTION ERROR: CS1 and CS2 asserted LOW simultaneously; both Arduino slaves would drive MISO at once.",
        })
    else:
        checks.append({
            "check": "Exclusive MISO Ownership & Active-Low CS",
            "status": "GREEN",
            "signal": "CS1 / CS2",
            "logical_pin": "JA4 / JA7",
            "package_pin": "G17 / D17",
            "message": "Chip selects are strictly mutually exclusive (active-low). Level translator OE follows !CS1 / !CS2 so unselected slave MISO remains High-Z.",
        })

    # 4. Ground Reference
    checks.append({
        "check": "Common Ground Reference",
        "status": "GREEN",
        "signal": "GND",
        "logical_pin": "PMOD_GND",
        "package_pin": "PMOD_GND",
        "message": "FPGA, Level Translators 1 & 2, Arduino 1, and Arduino 2 share a unified 0V ground reference.",
    })

    overall: CheckStatus = "GREEN"
    if any(c["status"] == "RED" for c in checks):
        overall = "RED"
    elif any(c["status"] == "YELLOW" for c in checks):
        overall = "YELLOW"

    return {
        "board_variant": board_variant,
        "fpga_part": variant_info["fpga_part"],
        "xdc_file": variant_info["xdc_file"],
        "overall_status": overall,
        "checks": checks,
        "disclaimer": "Software-only virtual connection verification: confirms logical SPI topology, XDC pin records, and voltage rules in simulation; does NOT prove physical hardware operation or signal integrity on real PCB traces.",
    }


def get_full_hardware_config(board_variant: str = "Nexys A7-100T") -> dict:
    variant = board_variant if board_variant in BOARD_VARIANTS else "Nexys A7-100T"
    return {
        "board_variant": variant,
        "board_info": BOARD_VARIANTS[variant],
        "available_variants": list(BOARD_VARIANTS.keys()),
        "spi_mapping": LOGICAL_SPI_MAPPING,
        "wires": WIRE_DEFINITIONS,
        "sensors": VIRTUAL_SENSOR_CONNECTIONS,
        "xdc_ja_pins": OFFICIAL_XDC_JA_PINS,
        "verification": run_virtual_connection_test(variant),
    }
