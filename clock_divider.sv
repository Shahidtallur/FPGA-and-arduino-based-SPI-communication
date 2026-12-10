// Clock Divider for 100 MHz Nexys A7 System Clock
// Generates half-period toggle enables for 500 kHz, 1 MHz, 2 MHz, and 4 MHz SCLK
module clock_divider (
    input  logic       clk_100mhz,
    input  logic       rst_n,
    input  logic [1:0] freq_sel,      // 00: 500kHz, 01: 1MHz, 10: 2MHz, 11: 4MHz
    output logic       half_tick
);
    logic [7:0] counter;
    logic [7:0] max_count;

    always_comb begin
        case (freq_sel)
            2'b00: max_count = 8'd99; // 100 MHz / (2 * 100) = 500 kHz
            2'b01: max_count = 8'd49; // 100 MHz / (2 * 50)  = 1 MHz
            2'b10: max_count = 8'd24; // 100 MHz / (2 * 25)  = 2 MHz
            2'b11: max_count = 8'd12; // 100 MHz / (2 * 13)  ~ 3.85-4 MHz nominal
        endcase
    end

    always_ff @(posedge clk_100mhz or negedge rst_n) begin
        if (!rst_n) begin
            counter   <= 8'd0;
            half_tick <= 1'b0;
        end else if (counter >= max_count) begin
            counter   <= 8'd0;
            half_tick <= 1'b1;
        end else begin
            counter   <= counter + 8'd1;
            half_tick <= 1'b0;
        end
    end
endmodule
