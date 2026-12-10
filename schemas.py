from typing import Literal, Optional, Union
from pydantic import BaseModel, Field


class Arduino1Readings(BaseModel):
    temperature: float = Field(..., ge=-40.0, le=125.0)
    humidity: float = Field(..., ge=0.0, le=100.0)
    vibration: float = Field(..., ge=0.0, le=16.0)
    pressure: float = Field(..., ge=300.0, le=1100.0)


class Arduino2Readings(BaseModel):
    temperature: float = Field(..., ge=-40.0, le=125.0)
    gas: float = Field(..., ge=0.0, le=5000.0)
    light: float = Field(..., ge=0.0, le=10000.0)
    motion: Literal["DETECTED", "CLEAR"] = "DETECTED"


class SubmitRequestPayload(BaseModel):
    arduino_id: Literal[1, 2]
    priority: Literal["HIGH", "MEDIUM", "LOW"]
    readings: Union[Arduino1Readings, Arduino2Readings]


class BoardVariantPayload(BaseModel):
    board_variant: Literal["Nexys A7-100T", "Nexys A7-50T"]


class VerifyConnectionPayload(BaseModel):
    board_variant: Literal["Nexys A7-100T", "Nexys A7-50T"] = "Nexys A7-100T"
    bypass_level_translator: bool = False
    simulate_dual_cs_fault: bool = False
    unverified_pin_override: Optional[str] = None


class InjectErrorPayload(BaseModel):
    enabled: bool = True


class AdaptiveConfigPayload(BaseModel):
    adaptive_enabled: Optional[bool] = None
    manual_freq_hz: Optional[Literal[500000, 1000000, 2000000, 4000000]] = None


class ExperimentRunPayload(BaseModel):
    name: str = Field(default="Experiment Run", min_length=1, max_length=120)
    num_requests: int = Field(default=24, ge=5, le=200)
    channel_noise_pct: float = Field(default=18.0, ge=0.0, le=60.0)
    fixed_conventional_freq_hz: Literal[500000, 1000000, 2000000, 4000000] = 4000000
    high_priority_ratio: float = Field(default=0.35, ge=0.1, le=0.8)
    seed: int = Field(default=42, ge=1, le=99999)
