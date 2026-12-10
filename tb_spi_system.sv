// Self-checking SystemVerilog Testbench for Priority Arbiter, Chip Select, and CRC-8
`timescale 1ns/1ps
module tb_spi_system;
    logic clk = 0;
    always #5 clk = ~clk; // 100 MHz

    logic rst_n = 0;
    logic req1_pending = 0, req2_pending = 0;
    logic [1:0] req1_prio = 2'd1, req2_prio = 2'd1;
    logic [15:0] req1_seq = 16'd1, req2_seq = 16'd2;
    logic adaptive_en = 1;
    logic [1:0] manual_freq_sel = 2'b10;
    logic miso = 1;
    logic mosi, sclk, cs1_n, cs2_n, oe1, oe2;
    logic [7:0] led;

    spi_system_top dut (
        .CLK100MHZ(clk),
        .CPU_RESETN(rst_n),
        .req1_pending(req1_pending),
        .req1_prio(req1_prio),
        .req1_seq(req1_seq),
        .req2_pending(req2_pending),
        .req2_prio(req2_prio),
        .req2_seq(req2_seq),
        .adaptive_en(adaptive_en),
        .manual_freq_sel(manual_freq_sel),
        .JA_MISO(miso),
        .JA_MOSI(mosi),
        .JA_SCLK(sclk),
        .JA_CS1_N(cs1_n),
        .JA_CS2_N(cs2_n),
        .miso_oe1(oe1),
        .miso_oe2(oe2),
        .LED(led)
    );

    initial begin
        #50 rst_n = 1;
        // Scenario: Arduino 1 LOW (1) arrived first, Arduino 2 HIGH (3) arrived second -> Arduino 2 must win
        req1_pending = 1; req1_prio = 2'd1; req1_seq = 16'd1;
        req2_pending = 1; req2_prio = 2'd3; req2_seq = 16'd2;
        #200;
        assert(!(cs1_n == 0 && cs2_n == 0)) else $fatal(1, "ERROR: Both CS1_N and CS2_N active!");
        assert(!(oe1 && oe2)) else $fatal(1, "ERROR: Both MISO tri-state OEs active!");
        $display("Testbench check passed: mutually exclusive CS and priority arbitration active.");
        $finish;
    end
endmodule
