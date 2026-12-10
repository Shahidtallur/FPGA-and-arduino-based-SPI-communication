"""
Virtual Hardware Models:
- VirtualFpgaMaster (Nexys A7 Artix-7 SPI Master + Priority Arbiter + CRC-8 + Adaptive Clock)
- VirtualArduinoSlave (Arduino Uno 1 & 2 SPI Slaves with manual sensor mailboxes + tri-state MISO)
"""

from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, Optional


@dataclass
class VirtualArduinoSlave:
    arduino_id: int
    name: str
    logic_voltage_v: float = 5.0
    cs_active: bool = False
    miso_driver_state: str = "HI_Z"
    translator_oe: bool = False
    latest_sensor_readings: Dict[str, float | str] = field(default_factory=dict)
    pending_mailbox_count: int = 0

    def set_chip_select(self, selected: bool) -> None:
        self.cs_active = selected
        self.translator_oe = selected
        self.miso_driver_state = "DRIVING" if selected else "HI_Z"


@dataclass
class VirtualFpgaMaster:
    board_variant: str = "Nexys A7-100T"
    logic_voltage_v: float = 3.3
    spi_mode: int = 0
    cpol: int = 0
    cpha: int = 0
    cs1_state: str = "HIGH"
    cs2_state: str = "HIGH"
    active_arduino: Optional[int] = None

    def assert_cs(self, arduino_id: Optional[int]) -> None:
        """Strictly mutually exclusive active-low CS1 / CS2 control."""
        if arduino_id == 1:
            self.cs1_state = "LOW"
            self.cs2_state = "HIGH"
            self.active_arduino = 1
        elif arduino_id == 2:
            self.cs1_state = "HIGH"
            self.cs2_state = "LOW"
            self.active_arduino = 2
        else:
            self.cs1_state = "HIGH"
            self.cs2_state = "HIGH"
            self.active_arduino = None
