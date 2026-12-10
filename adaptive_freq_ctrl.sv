// Adaptive SPI Clock Frequency Controller
// Selects between 500 kHz (00), 1 MHz (01), 2 MHz (10), and 4 MHz (11)
// based on recent packet error events and consecutive clean packets.
module adaptive_freq_ctrl (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       adaptive_en,
    input  logic [1:0] manual_freq_sel,
    input  logic       pkt_done,
    input  logic       pkt_crc_err,
    output logic [1:0] freq_sel,
    output logic [1:0] prev_freq_sel
);
    logic [1:0] current_freq;
    logic [2:0] clean_streak;

    assign freq_sel = adaptive_en ? current_freq : manual_freq_sel;

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            current_freq  <= 2'b10; // Default nominal start: 2 MHz
            prev_freq_sel <= 2'b10;
            clean_streak  <= 3'd0;
        end else if (adaptive_en && pkt_done) begin
            if (pkt_crc_err) begin
                clean_streak <= 3'd0;
                if (current_freq > 2'b00) begin
                    prev_freq_sel <= current_freq;
                    current_freq  <= current_freq - 2'b01; // Step down frequency on error
                end
            end else begin
                if (clean_streak >= 3'd3) begin
                    clean_streak <= 3'd0;
                    if (current_freq < 2'b11) begin
                        prev_freq_sel <= current_freq;
                        current_freq  <= current_freq + 2'b01; // Step up after 4 clean packets
                    end
                end else begin
                    clean_streak <= clean_streak + 3'd1;
                end
            end
        end
    end
endmodule
