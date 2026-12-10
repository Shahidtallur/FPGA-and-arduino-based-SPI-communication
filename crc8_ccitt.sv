// CRC-8-CCITT Error Detection Unit (Polynomial x^8 + x^2 + x + 1 = 0x07)
module crc8_ccitt (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       clear,
    input  logic       data_valid,
    input  logic [7:0] data_in,
    output logic [7:0] crc_out
);
    function automatic logic [7:0] next_crc8(input logic [7:0] crc, input logic [7:0] d);
        logic [7:0] c;
        c = crc ^ d;
        for (int i = 0; i < 8; i++) begin
            if (c[7])
                c = (c << 1) ^ 8'h07;
            else
                c = (c << 1);
        end
        return c;
    endfunction

    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            crc_out <= 8'h00;
        end else if (clear) begin
            crc_out <= 8'h00;
        end else if (data_valid) begin
            crc_out <= next_crc8(crc_out, data_in);
        end
    end
endmodule
