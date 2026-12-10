import asyncio
from database.db import SessionLocal
from backend.main import (
    clear_transaction_history,
    execute_next,
    export_csv,
    export_pdf,
    health,
    inject_error,
    list_rtl_files,
    process_all,
    reset_simulation,
    run_experiment,
    submit_sensor_request,
)
from backend.schemas import (
    Arduino1Readings,
    Arduino2Readings,
    ExperimentRunPayload,
    InjectErrorPayload,
    SubmitRequestPayload,
)


def test_full_api_workflow():
    async def _run():
        assert health()["status"] == "ok"
        await reset_simulation()

        db = SessionLocal()
        try:
            clear_transaction_history(db=db)

            await submit_sensor_request(
                SubmitRequestPayload(
                    arduino_id=1,
                    priority="LOW",
                    readings=Arduino1Readings(temperature=36.0, humidity=65.0, vibration=0.8, pressure=1012.0),
                )
            )
            await submit_sensor_request(
                SubmitRequestPayload(
                    arduino_id=2,
                    priority="HIGH",
                    readings=Arduino2Readings(temperature=29.0, gas=240.0, light=450.0, motion="DETECTED"),
                )
            )

            await inject_error(InjectErrorPayload(enabled=True))
            ex = await execute_next(db=db)
            assert ex["executed"] is True
            assert ex["transaction"]["request"]["arduino_id"] == 2
            assert ex["transaction"]["request"]["retries"] == 1
            assert len(ex["transaction"]["attempts"]) == 2

            proc = await process_all(db=db)
            assert proc["processed_count"] == 1

            exp = run_experiment(
                ExperimentRunPayload(
                    name="API Benchmark",
                    num_requests=15,
                    channel_noise_pct=20.0,
                    fixed_conventional_freq_hz=4000000,
                    high_priority_ratio=0.35,
                    seed=42,
                ),
                db=db,
            )
            assert exp["conventional"]["packets_transmitted"] == 15

            csv_res = export_csv(db=db)
            assert csv_res.status_code == 200

            pdf_res = export_pdf(db=db)
            assert pdf_res.status_code == 200
            assert pdf_res.body[:4] == b"%PDF"

            rtl = list_rtl_files()
            assert "spi_system_top.sv" in rtl["files"]
        finally:
            clear_transaction_history(db=db)
            db.close()

    asyncio.run(_run())
