# Adaptive, Error-Resilient FPGA & Arduino SPI 3D Engineering Laboratory

A complete, software-only interactive 3D engineering laboratory for the ECE mini-project:
**"Design and Performance Evaluation of an Adaptive, Error-Resilient SPI Communication System for Multi-Sensor Monitoring Applications."**

## Project Structure
- `rtl/` — Synthesizable SystemVerilog RTL (`spi_master_controller.sv`, `clock_divider.sv`, `chip_select_controller.sv`, `priority_arbiter.sv`, `crc8_ccitt.sv`, `adaptive_freq_ctrl.sv`, `spi_system_top.sv`, `tb_spi_system.sv`) and official Digilent `Nexys-A7-100T-Master.xdc` / `Nexys-A7-50T-Master.xdc` constraints.
- `simulation/` — Python SPI Mode 0 protocol engine, deterministic priority arbiter, CRC-8-CCITT framing & fault injection, adaptive clock controller, virtual FPGA/Arduino models, and `pytest` / `unittest` suite.
- `database/` — SQLAlchemy + SQLite (`spi_lab.db`) models for persisted SPI transaction history and performance comparison experiments.
- `backend/` — FastAPI REST + WebSocket server with Pandas CSV export and ReportLab PDF engineering report export.
- `frontend/` — React + TypeScript + Tailwind CSS + Three.js / React Three Fiber / Drei + Recharts UI featuring:
  1. **Dashboard 1**: FPGA Artix-7 3D Explorer (Nexys A7 only, 19 selectable components, 9 educational topics, 8-module SPI architecture)
  2. **Dashboard 2**: Arduino Uno R3 3D Explorer (Arduino Uno only, 17 selectable components & pins, SPI/I2C/UART/ADC/PWM explanations)
  3. **Dashboard 3**: Complete SPI Project Simulator (Center Nexys A7, Left Arduino 1 + sensors, Right Arduino 2 + sensors, Between tri-state level translators, drag & reposition with live wire updates, manual sensor inputs, priority arbitration, CRC-8 fault injection, adaptive frequency scaling, live waveform & charts)
  4. Connection Diagram, Simulation History, Performance Analysis (Conventional vs Adaptive Priority SPI), and Project Documentation.

## Running Locally
1. Backend (from `spi-fpga-lab/`):
   `python -m uvicorn backend.main:app --host 127.0.0.1 --port 8000`
2. Frontend (from `spi-fpga-lab/frontend/`):
   `npm.cmd run dev`
3. Open `http://localhost:5173`
