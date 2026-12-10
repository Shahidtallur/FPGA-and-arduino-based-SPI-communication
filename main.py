from __future__ import annotations
import io
import json
from pathlib import Path
from typing import List

import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response, StreamingResponse
from reportlab.lib import colors
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle
from sqlalchemy.orm import Session

from backend.schemas import (
    AdaptiveConfigPayload,
    BoardVariantPayload,
    ExperimentRunPayload,
    InjectErrorPayload,
    SubmitRequestPayload,
    VerifyConnectionPayload,
)
from database.db import Base, engine as db_engine, get_db
from database.models import ExperimentRecord, TransactionRecord
from simulation.engine import SpiSimulationEngine, run_comparison_experiment
from simulation.hardware_config import get_full_hardware_config, run_virtual_connection_test

Base.metadata.create_all(bind=db_engine)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RTL_DIR = PROJECT_ROOT / "rtl"

app = FastAPI(
    title="Adaptive Error-Resilient FPGA-Arduino SPI Engineering Laboratory API",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

sim_engine = SpiSimulationEngine(board_variant="Nexys A7-100T")


class ConnectionManager:
    def __init__(self) -> None:
        self.active_connections: List[WebSocket] = []

    async def connect(self, websocket: WebSocket) -> None:
        await websocket.accept()
        self.active_connections.append(websocket)

    def disconnect(self, websocket: WebSocket) -> None:
        if websocket in self.active_connections:
            self.active_connections.remove(websocket)

    async def broadcast_state(self, state: dict) -> None:
        dead: List[WebSocket] = []
        for connection in self.active_connections:
            try:
                await connection.send_json({"type": "STATE_UPDATE", "data": state})
            except Exception:
                dead.append(connection)
        for d in dead:
            self.disconnect(d)


ws_manager = ConnectionManager()


def _persist_transaction(db: Session, tx_payload: dict) -> None:
    req = tx_payload["request"]
    spi = tx_payload["spi"]
    rec = TransactionRecord(
        request_id=req["request_id"],
        arduino_id=req["arduino_id"],
        priority=req["priority"],
        priority_value=req["priority_value"],
        board_variant=sim_engine.board_variant,
        spi_freq_hz=spi["clock_hz"],
        hex_packet=req["packet"]["hex_string"],
        crc_hex=req["packet"]["crc_hex"],
        sensor_readings_json=json.dumps(req["sensor_readings"]),
        status=req["status"],
        retries=req["retries"],
        error_injected=req["error_injected"],
        latency_us=req["latency_us"],
        recovery_time_us=req["recovery_time_us"],
    )
    db.add(rec)
    db.commit()


@app.get("/api/health")
def health():
    return {"status": "ok", "board_variant": sim_engine.board_variant}


@app.get("/api/hardware/config")
def get_hardware_config(variant: str | None = None):
    return get_full_hardware_config(variant or sim_engine.board_variant)


@app.post("/api/hardware/variant")
async def set_hardware_variant(payload: BoardVariantPayload):
    cfg = sim_engine.set_board_variant(payload.board_variant)
    await ws_manager.broadcast_state(sim_engine.get_state())
    return cfg


@app.post("/api/hardware/verify")
def verify_hardware_connections(payload: VerifyConnectionPayload):
    return run_virtual_connection_test(
        board_variant=payload.board_variant,
        bypass_level_translator=payload.bypass_level_translator,
        simulate_dual_cs_fault=payload.simulate_dual_cs_fault,
        unverified_pin_override=payload.unverified_pin_override,
    )


@app.get("/api/rtl/files")
def list_rtl_files():
    sv_files = sorted([f.name for f in RTL_DIR.glob("*.sv")])
    xdc_files = sorted([f"constraints/{f.name}" for f in (RTL_DIR / "constraints").glob("*.xdc")])
    return {"files": sv_files + xdc_files}


@app.get("/api/rtl/content")
def get_rtl_content(file: str):
    target = (RTL_DIR / file).resolve()
    if not str(target).startswith(str(RTL_DIR.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="RTL or XDC file not found")
    return {"file": file, "content": target.read_text(encoding="utf-8")}


@app.get("/api/simulation/state")
def get_simulation_state():
    return sim_engine.get_state()


@app.post("/api/simulation/submit")
async def submit_sensor_request(payload: SubmitRequestPayload):
    req = sim_engine.submit_request(
        arduino_id=payload.arduino_id,
        readings=payload.readings.model_dump(),
        priority=payload.priority,
    )
    state = sim_engine.get_state()
    await ws_manager.broadcast_state(state)
    return {"submitted": req, "state": state}


@app.post("/api/simulation/arbitrate")
async def run_arbitration():
    decision = sim_engine.run_arbitration_preview()
    state = sim_engine.get_state()
    await ws_manager.broadcast_state(state)
    return {"decision": decision, "state": state}


@app.post("/api/simulation/execute-next")
async def execute_next(db: Session = Depends(get_db)):
    result = sim_engine.execute_next_request()
    if result.get("executed"):
        _persist_transaction(db, result["transaction"])
    await ws_manager.broadcast_state(result["state"])
    return result


@app.post("/api/simulation/process-all")
async def process_all(db: Session = Depends(get_db)):
    result = sim_engine.process_all_pending()
    for tx in result["transactions"]:
        _persist_transaction(db, tx)
    await ws_manager.broadcast_state(result["state"])
    return result


@app.post("/api/simulation/pause")
async def pause_processing():
    sim_engine.processing_paused = True
    sim_engine._log("SYSTEM", "INFO", "Queue processing paused by user.")
    state = sim_engine.get_state()
    await ws_manager.broadcast_state(state)
    return state


@app.post("/api/simulation/inject-error")
async def inject_error(payload: InjectErrorPayload):
    res = sim_engine.inject_error_next_transaction(payload.enabled)
    state = sim_engine.get_state()
    await ws_manager.broadcast_state(state)
    return {**res, "state": state}


@app.post("/api/simulation/adaptive")
async def configure_adaptive(payload: AdaptiveConfigPayload):
    if payload.adaptive_enabled is not None:
        sim_engine.adaptive.enabled = payload.adaptive_enabled
        sim_engine.adaptive.last_decision = "MODE_CHANGED"
        sim_engine.adaptive.last_reason = (
            "Adaptive SPI clock scaling enabled."
            if payload.adaptive_enabled
            else f"Adaptive mode disabled; manual clock held at {sim_engine.adaptive.current_freq_hz // 1000} kHz."
        )
        sim_engine._log("ADAPTIVE_CTRL", "INFO", sim_engine.adaptive.last_reason)
    if payload.manual_freq_hz is not None:
        sim_engine.adaptive.set_manual_frequency(payload.manual_freq_hz)
        sim_engine._log("ADAPTIVE_CTRL", "INFO", sim_engine.adaptive.last_reason)
    state = sim_engine.get_state()
    await ws_manager.broadcast_state(state)
    return state


@app.post("/api/simulation/reset")
async def reset_simulation():
    state = sim_engine.reset()
    await ws_manager.broadcast_state(state)
    return state


@app.get("/api/history/transactions")
def get_transaction_history(limit: int = 100, db: Session = Depends(get_db)):
    rows = db.query(TransactionRecord).order_by(TransactionRecord.id.desc()).limit(limit).all()
    return [
        {
            "id": r.id,
            "request_id": r.request_id,
            "arduino_id": r.arduino_id,
            "priority": r.priority,
            "priority_value": r.priority_value,
            "board_variant": r.board_variant,
            "spi_freq_hz": r.spi_freq_hz,
            "hex_packet": r.hex_packet,
            "crc_hex": r.crc_hex,
            "sensor_readings": json.loads(r.sensor_readings_json),
            "status": r.status,
            "retries": r.retries,
            "error_injected": r.error_injected,
            "latency_us": r.latency_us,
            "recovery_time_us": r.recovery_time_us,
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }
        for r in rows
    ]


@app.delete("/api/history/transactions")
def clear_transaction_history(db: Session = Depends(get_db)):
    deleted = db.query(TransactionRecord).delete()
    db.commit()
    return {"deleted": deleted}


@app.get("/api/experiments")
def list_experiments(db: Session = Depends(get_db)):
    rows = db.query(ExperimentRecord).order_by(ExperimentRecord.id.desc()).limit(30).all()
    return [
        {
            "id": r.id,
            "name": r.name,
            "parameters": json.loads(r.parameters_json),
            "conventional": json.loads(r.conventional_json),
            "adaptive_priority": json.loads(r.adaptive_json),
            "frequency_trace": json.loads(r.frequency_trace_json),
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }
        for r in rows
    ]


@app.post("/api/experiments/run")
def run_experiment(payload: ExperimentRunPayload, db: Session = Depends(get_db)):
    result = run_comparison_experiment(
        num_requests=payload.num_requests,
        channel_noise_pct=payload.channel_noise_pct,
        fixed_conventional_freq_hz=payload.fixed_conventional_freq_hz,
        high_priority_ratio=payload.high_priority_ratio,
        seed=payload.seed,
    )
    rec = ExperimentRecord(
        name=payload.name,
        parameters_json=json.dumps(result["parameters"]),
        conventional_json=json.dumps(result["conventional"]),
        adaptive_json=json.dumps(result["adaptive_priority"]),
        frequency_trace_json=json.dumps(result["frequency_trace"]),
    )
    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {"id": rec.id, "name": rec.name, **result}


@app.get("/api/export/csv")
def export_csv(db: Session = Depends(get_db)):
    rows = db.query(TransactionRecord).order_by(TransactionRecord.id.asc()).all()
    records = [
        {
            "id": r.id,
            "request_id": r.request_id,
            "arduino_id": r.arduino_id,
            "priority": r.priority,
            "priority_value": r.priority_value,
            "board_variant": r.board_variant,
            "spi_freq_hz": r.spi_freq_hz,
            "hex_packet": r.hex_packet,
            "crc_hex": r.crc_hex,
            "sensor_readings": r.sensor_readings_json,
            "status": r.status,
            "retries": r.retries,
            "error_injected": r.error_injected,
            "latency_us": r.latency_us,
            "recovery_time_us": r.recovery_time_us,
            "created_at": r.created_at.isoformat() if r.created_at else "",
        }
        for r in rows
    ]
    df = pd.DataFrame(records)
    buf = io.StringIO()
    df.to_csv(buf, index=False)
    return StreamingResponse(
        iter([buf.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=spi_simulation_history.csv"},
    )


@app.get("/api/export/pdf")
def export_pdf(db: Session = Depends(get_db)):
    buf = io.BytesIO()
    doc = SimpleDocTemplate(buf, pagesize=letter)
    styles = getSampleStyleSheet()
    elements = []

    elements.append(Paragraph("ECE Mini-Project Engineering Report", styles["Title"]))
    elements.append(
        Paragraph(
            "Design and Performance Evaluation of an Adaptive, Error-Resilient SPI Communication System for Multi-Sensor Monitoring Applications",
            styles["Heading2"],
        )
    )
    elements.append(Spacer(1, 10))
    elements.append(
        Paragraph(
            f"Target FPGA Variant: {sim_engine.board_variant} | Software-Only Virtual Hardware Simulation Report",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 14))

    metrics = sim_engine.get_metrics()
    metric_rows = [
        ["Metric", "Observed Simulation Value"],
        ["Packets Transmitted", str(metrics["packets_transmitted"])],
        ["Successful Packets", str(metrics["successful_packets"])],
        ["Failed Packets (CRC Mismatch)", str(metrics["failed_packets"])],
        ["Retransmissions", str(metrics["retransmissions"])],
        ["Packet Error Rate (%)", f"{metrics['packet_error_rate_pct']}%"],
        ["Average Latency (us)", f"{metrics['average_latency_us']} us"],
        ["Average Recovery Time (us)", f"{metrics['average_recovery_us']} us"],
        ["Effective Throughput (kbps)", f"{metrics['throughput_kbps']} kbps"],
    ]
    t = Table(metric_rows, colWidths=[240, 220])
    t.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("FONTSIZE", (0, 0), (-1, -1), 9),
        ])
    )
    elements.append(Paragraph("Live Simulation Telemetry Summary", styles["Heading3"]))
    elements.append(t)
    elements.append(Spacer(1, 16))

    exps = db.query(ExperimentRecord).order_by(ExperimentRecord.id.desc()).limit(3).all()
    if exps:
        elements.append(Paragraph("Recent Performance Evaluation Experiments", styles["Heading3"]))
        exp_rows = [["Experiment", "Conv. Success %", "Adaptive Success %", "Conv. Prio Resp (us)", "Adaptive Prio Resp (us)"]]
        for e in exps:
            c = json.loads(e.conventional_json)
            a = json.loads(e.adaptive_json)
            exp_rows.append([
                e.name,
                f"{c['success_pct']}%",
                f"{a['success_pct']}%",
                f"{c['priority_response_time_us']}",
                f"{a['priority_response_time_us']}",
            ])
        et = Table(exp_rows, colWidths=[130, 85, 95, 95, 95])
        et.setStyle(
            TableStyle([
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#1e293b")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
            ])
        )
        elements.append(et)

    doc.build(elements)
    pdf_bytes = buf.getvalue()
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=spi_engineering_report.pdf"},
    )


@app.websocket("/ws/simulation")
async def websocket_simulation(websocket: WebSocket):
    await ws_manager.connect(websocket)
    try:
        await websocket.send_json({"type": "STATE_UPDATE", "data": sim_engine.get_state()})
        while True:
            _ = await websocket.receive_text()
            await websocket.send_json({"type": "STATE_UPDATE", "data": sim_engine.get_state()})
    except WebSocketDisconnect:
        ws_manager.disconnect(websocket)
