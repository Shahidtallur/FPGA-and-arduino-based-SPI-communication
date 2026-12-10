import unittest
from simulation.engine import SpiSimulationEngine, run_comparison_experiment
from simulation.hardware_config import run_virtual_connection_test
from simulation.packet import build_packet, corrupt_packet_bytes, verify_packet_bytes


class TestSpiSimulationEngine(unittest.TestCase):
    def test_packet_crc_and_corruption_detection(self):
        pkt = build_packet(1, 1, 3, {"temperature": 36.0, "humidity": 65.0, "vibration": 0.8, "pressure": 1012.0})
        ok = verify_packet_bytes(pkt["raw_bytes"])
        self.assertTrue(ok["valid"])
        self.assertEqual(ok["decoded_readings"]["temperature"], 36.0)

        bad_bytes, _ = corrupt_packet_bytes(pkt["raw_bytes"])
        bad = verify_packet_bytes(bad_bytes)
        self.assertFalse(bad["valid"])
        self.assertIn("CRC-8 mismatch", bad["reason"])

    def test_priority_arbitration_and_fifo_tiebreak(self):
        engine = SpiSimulationEngine()
        # Submit LOW first for Arduino 1, then HIGH for Arduino 2
        engine.submit_request(1, {"temperature": 30, "humidity": 50, "vibration": 0.5, "pressure": 1010}, "LOW")
        engine.submit_request(2, {"temperature": 28, "gas": 200, "light": 400, "motion": "DETECTED"}, "HIGH")
        res = engine.execute_next_request()
        self.assertTrue(res["executed"])
        self.assertEqual(res["transaction"]["request"]["arduino_id"], 2)
        self.assertEqual(res["transaction"]["request"]["priority"], "HIGH")

        # Equal priority tie-break (FIFO)
        engine.submit_request(2, {"temperature": 25, "gas": 100, "light": 300, "motion": "CLEAR"}, "MEDIUM")
        engine.submit_request(1, {"temperature": 31, "humidity": 55, "vibration": 0.2, "pressure": 1005}, "MEDIUM")
        # Remaining LOW (seq 1) vs two MEDIUMs (seq 3 and seq 4): seq 3 (Arduino 2) must go before seq 4 (Arduino 1)
        res2 = engine.execute_next_request()
        self.assertEqual(res2["transaction"]["request"]["sequence_number"], 3)

    def test_error_injection_and_retransmission(self):
        engine = SpiSimulationEngine()
        engine.submit_request(1, {"temperature": 36, "humidity": 65, "vibration": 0.8, "pressure": 1012}, "HIGH")
        engine.inject_error_next_transaction(True)
        res = engine.execute_next_request()
        attempts = res["transaction"]["attempts"]
        self.assertEqual(len(attempts), 2)
        self.assertEqual(attempts[0]["status"], "CRC_ERROR_REJECTED")
        self.assertEqual(attempts[1]["status"], "CRC_VERIFIED_RECOVERED")
        self.assertEqual(engine.retransmissions, 1)
        self.assertEqual(engine.failed_packets, 1)
        self.assertEqual(engine.successful_packets, 1)

    def test_virtual_connection_verification_states(self):
        green = run_virtual_connection_test("Nexys A7-100T")
        self.assertEqual(green["overall_status"], "GREEN")

        red_volt = run_virtual_connection_test("Nexys A7-100T", bypass_level_translator=True)
        self.assertEqual(red_volt["overall_status"], "RED")

        yellow_pin = run_virtual_connection_test("Nexys A7-50T", unverified_pin_override="Z99")
        self.assertEqual(yellow_pin["overall_status"], "YELLOW")

    def test_comparison_experiment(self):
        comp = run_comparison_experiment(num_requests=16, channel_noise_pct=20.0)
        self.assertEqual(comp["conventional"]["packets_transmitted"], 16)
        self.assertGreaterEqual(comp["adaptive_priority"]["success_pct"], comp["conventional"]["success_pct"])


if __name__ == "__main__":
    unittest.main()
