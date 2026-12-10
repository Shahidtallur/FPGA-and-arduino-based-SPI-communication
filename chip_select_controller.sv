// Mutually Exclusive Active-Low Chip Select Controller
// Enforces exclusive MISO bus ownership: CS1_N and CS2_N are NEVER low simultaneously.
module chip_select_controller (
    input  logic       clk,
    input  logic       rst_n,
    input  logic       cs_enable,     // Assert active slave selection
    input  logic       slave_sel,     // 0 = Arduino 1 (CS1), 1 = Arduino 2 (CS2)
    output logic       cs1_n,
    output logic       cs2_n,
    output logic       miso_oe1,      // Tri-state translator 1 output-enable (active high)
    output logic       miso_oe2       // Tri-state translator 2 output-enable (active high)
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            cs1_n    <= 1'b1;
            cs2_n    <= 1'b1;
            miso_oe1 <= 1'b0;
            miso_oe2 <= 1'b0;
        end else if (!cs_enable) begin
            cs1_n    <= 1'b1;
            cs2_n    <= 1'b1;
            miso_oe1 <= 1'b0;
            miso_oe2 <= 1'b0;
        end else if (slave_sel == 1'b0) begin
            cs1_n    <= 1'b0;
            cs2_n    <= 1'b1;
            miso_oe1 <= 1'b1;
            miso_oe2 <= 1'b0;
        end else begin
            cs1_n    <= 1'b1;
            cs2_n    <= 1'b0;
            miso_oe1 <= 1'b0;
            miso_oe2 <= 1'b1;
        end
    end
endmodule
