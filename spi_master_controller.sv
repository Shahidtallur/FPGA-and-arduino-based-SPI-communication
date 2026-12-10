// SPI Mode 0 (CPOL=0, CPHA=0) Master Byte Transceiver
// MSB first, 8-bit transfer units. Sample MISO on rising edge, shift MOSI on falling edge.
module spi_master_controller (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       half_tick,
    input  logic       start_byte,
    input  logic [7:0] tx_byte,
    output logic [7:0] rx_byte,
    output logic       byte_done,
    output logic       sclk,
    output logic       mosi,
    input  logic       miso
);
    typedef enum logic [1:0] {
        IDLE    = 2'b00,
        LEADING = 2'b01, // Rising edge: sample MISO
        TRAILING= 2'b10  // Falling edge: shift MOSI
    } state_t;

    state_t state;
    logic [7:0] tx_shift;
    logic [7:0] rx_shift;
    logic [2:0] bit_cnt;

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            state     <= IDLE;
            sclk      <= 1'b0; // CPOL=0
            mosi      <= 1'b0;
            tx_shift  <= 8'h00;
            rx_shift  <= 8'h00;
            rx_byte   <= 8'h00;
            bit_cnt   <= 3'd0;
            byte_done <= 1'b0;
        end else begin
            byte_done <= 1'b0;
            case (state)
                IDLE: begin
                    sclk <= 1'b0;
                    if (start_byte) begin
                        tx_shift <= tx_byte;
                        mosi     <= tx_byte[7]; // CPHA=0: MSB valid before first rising edge
                        bit_cnt  <= 3'd7;
                        state    <= LEADING;
                    end
                end
                LEADING: begin
                    if (half_tick) begin
                        sclk     <= 1'b1; // Rising edge: sample MISO
                        rx_shift <= {rx_shift[6:0], miso};
                        state    <= TRAILING;
                    end
                end
                TRAILING: begin
                    if (half_tick) begin
                        sclk <= 1'b0; // Falling edge: update MOSI
                        if (bit_cnt == 3'd0) begin
                            rx_byte   <= rx_shift;
                            byte_done <= 1'b1;
                            state     <= IDLE;
                        end else begin
                            bit_cnt  <= bit_cnt - 3'd1;
                            tx_shift <= {tx_shift[6:0], 1'b0};
                            mosi     <= tx_shift[6];
                            state    <= LEADING;
                        end
                    end
                end
                default: state <= IDLE;
            endcase
        end
    end
endmodule
