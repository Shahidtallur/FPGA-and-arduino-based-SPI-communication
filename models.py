from datetime import datetime, timezone
from sqlalchemy import Boolean, Column, DateTime, Float, Integer, String, Text
from database.db import Base


def utc_now():
    return datetime.now(timezone.utc)


class TransactionRecord(Base):
    __tablename__ = "transaction_records"

    id = Column(Integer, primary_key=True, index=True)
    request_id = Column(Integer, nullable=False, index=True)
    arduino_id = Column(Integer, nullable=False)
    priority = Column(String(16), nullable=False)
    priority_value = Column(Integer, nullable=False)
    board_variant = Column(String(32), nullable=False)
    spi_freq_hz = Column(Integer, nullable=False)
    hex_packet = Column(String(128), nullable=False)
    crc_hex = Column(String(16), nullable=False)
    sensor_readings_json = Column(Text, nullable=False)
    status = Column(String(32), nullable=False)
    retries = Column(Integer, default=0)
    error_injected = Column(Boolean, default=False)
    latency_us = Column(Float, default=0.0)
    recovery_time_us = Column(Float, default=0.0)
    created_at = Column(DateTime, default=utc_now)


class ExperimentRecord(Base):
    __tablename__ = "experiment_records"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(128), nullable=False)
    parameters_json = Column(Text, nullable=False)
    conventional_json = Column(Text, nullable=False)
    adaptive_json = Column(Text, nullable=False)
    frequency_trace_json = Column(Text, nullable=False)
    created_at = Column(DateTime, default=utc_now)
