// Top-Level Adaptive, Error-Resilient Priority-Driven SPI Master System
// Integrates all 8 architectural units:
// 1. SPI Master Controller, 2. Clock Divider, 3. Chip Select Controller,
// 4. Priority Arbitration Unit, 5. Data Buffer, 6. Error Detection Unit,
// 7. Adaptive Control Unit, 8. SPI State Machine.
module spi_system_top #(
    parameter int PACKET_BYTES = 15
) (
    input  logic       CLK100MHZ,
    input  logic       CPU_RESETN,
    input  logic       req1_pending,
    input  logic [1:0] req1_prio,
    input  logic [15:0] req1_seq,
    input  logic       req2_pending,
    input  logic [1:0] req2_prio,
    input  logic [15:0] req2_seq,
    input  logic       adaptive_en,
    input  logic [1:0] manual_freq_sel,
    input  logic       JA_MISO,
    output logic       JA_MOSI,
    output logic       JA_SCLK,
    output logic       JA_CS1_N,
    output logic       JA_CS2_N,
    output logic       miso_oe1,
    output logic       miso_oe2,
    output logic [7:0] LED
);
    typedef enum logic [2:0] {
        FSM_IDLE      = 3'd0,
        FSM_ARBITRATE = 3'd1,
        FSM_SELECT    = 3'd2,
        FSM_TRANSFER  = 3'd3,
        FSM_CHECK_CRC = 3'd4,
        FSM_RETRANSMIT= 3'd5,
        FSM_COMPLETE  = 3'd6
    } fsm_state_t;

    fsm_state_t fsm_state;

    logic       half_tick;
    logic [1:0] freq_sel, prev_freq_sel;
    logic       grant_valid, grant_slave, grant_ack;
    logic [1:0] granted_prio;
    logic       cs_enable, slave_sel;
    logic       start_byte, byte_done;
    logic [7:0] tx_byte, rx_byte;
    logic       crc_clear, crc_valid;
    logic [7:0] crc_out, rx_crc_byte;
    logic       pkt_done, pkt_crc_err;

    // Data Buffer (stores received packet bytes)
    logic [7:0] data_buffer [0:PACKET_BYTES-1];
    logic [3:0] byte_idx;
    logic [2:0] retry_count;

    clock_divider u_clk_div (
        .clk_100mhz(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .freq_sel(freq_sel),
        .half_tick(half_tick)
    );

    priority_arbiter u_arbiter (
        .clk(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .req1_pending(req1_pending),
        .req1_prio(req1_prio),
        .req1_seq(req1_seq),
        .req2_pending(req2_pending),
        .req2_prio(req2_prio),
        .req2_seq(req2_seq),
        .grant_ack(grant_ack),
        .grant_valid(grant_valid),
        .grant_slave(grant_slave),
        .granted_prio(granted_prio)
    );

    chip_select_controller u_cs_ctrl (
        .clk(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .cs_enable(cs_enable),
        .slave_sel(slave_sel),
        .cs1_n(JA_CS1_N),
        .cs2_n(JA_CS2_N),
        .miso_oe1(miso_oe1),
        .miso_oe2(miso_oe2)
    );

    spi_master_controller u_spi_master (
        .clk(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .half_tick(half_tick),
        .start_byte(start_byte),
        .tx_byte(tx_byte),
        .rx_byte(rx_byte),
        .byte_done(byte_done),
        .sclk(JA_SCLK),
        .mosi(JA_MOSI),
        .miso(JA_MISO)
    );

    crc8_ccitt u_crc (
        .clk(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .clear(crc_clear),
        .data_valid(crc_valid),
        .data_in(rx_byte),
        .crc_out(crc_out)
    );

    adaptive_freq_ctrl u_adaptive (
        .clk(CLK100MHZ),
        .rst_n(CPU_RESETN),
        .adaptive_en(adaptive_en),
        .manual_freq_sel(manual_freq_sel),
        .pkt_done(pkt_done),
        .pkt_crc_err(pkt_crc_err),
        .freq_sel(freq_sel),
        .prev_freq_sel(prev_freq_sel)
    );

    // Master SPI State Machine
    always_ff @(posedge CLK100MHZ or negedge CPU_RESETN) begin
        if (!CPU_RESETN) begin
            fsm_state   <= FSM_IDLE;
            cs_enable   <= 1'b0;
            slave_sel   <= 1'b0;
            grant_ack   <= 1'b0;
            start_byte  <= 1'b0;
            tx_byte     <= 8'h00;
            byte_idx    <= 4'd0;
            crc_clear   <= 1'b1;
            crc_valid   <= 1'b0;
            pkt_done    <= 1'b0;
            pkt_crc_err <= 1'b0;
            retry_count <= 3'd0;
            rx_crc_byte <= 8'h00;
        end else begin
            grant_ack   <= 1'b0;
            start_byte  <= 1'b0;
            crc_clear   <= 1'b0;
            crc_valid   <= 1'b0;
            pkt_done    <= 1'b0;
            pkt_crc_err <= 1'b0;

            case (fsm_state)
                FSM_IDLE: begin
                    cs_enable <= 1'b0;
                    if (grant_valid) begin
                        slave_sel <= grant_slave;
                        retry_count <= 3'd0;
                        fsm_state <= FSM_ARBITRATE;
                    end
                end
                FSM_ARBITRATE: begin
                    crc_clear <= 1'b1;
                    byte_idx  <= 4'd0;
                    fsm_state <= FSM_SELECT;
                end
                FSM_SELECT: begin
                    cs_enable  <= 1'b1;
                    tx_byte    <= (byte_idx == 4'd0) ? 8'hAA : 8'h00; // Poll command
                    start_byte <= 1'b1;
                    fsm_state  <= FSM_TRANSFER;
                end
                FSM_TRANSFER: begin
                    if (byte_done) begin
                        data_buffer[byte_idx] <= rx_byte;
                        if (byte_idx < PACKET_BYTES - 1) begin
                            crc_valid  <= 1'b1;
                            byte_idx   <= byte_idx + 4'd1;
                            tx_byte    <= 8'h00;
                            start_byte <= 1'b1;
                        end else begin
                            rx_crc_byte <= rx_byte;
                            fsm_state   <= FSM_CHECK_CRC;
                        end
                    end
                end
                FSM_CHECK_CRC: begin
                    cs_enable <= 1'b0;
                    pkt_done  <= 1'b1;
                    if (rx_crc_byte != crc_out) begin
                        pkt_crc_err <= 1'b1;
                        if (retry_count < 3'd3) begin
                            retry_count <= retry_count + 3'd1;
                            fsm_state   <= FSM_RETRANSMIT;
                        end else begin
                            grant_ack <= 1'b1;
                            fsm_state <= FSM_IDLE;
                        end
                    end else begin
                        fsm_state <= FSM_COMPLETE;
                    end
                end
                FSM_RETRANSMIT: begin
                    crc_clear <= 1'b1;
                    byte_idx  <= 4'd0;
                    fsm_state <= FSM_SELECT;
                end
                FSM_COMPLETE: begin
                    grant_ack <= 1'b1;
                    fsm_state <= FSM_IDLE;
                end
                default: fsm_state <= FSM_IDLE;
            endcase
        end
    end

    assign LED = {adaptive_en, freq_sel, !JA_CS2_N, !JA_CS1_N, pkt_crc_err, (fsm_state != FSM_IDLE), grant_valid};
endmodule
