// Priority Arbitration Unit
// Selects highest-priority pending request: HIGH (3) > MEDIUM (2) > LOW (1).
// Tie-breaker: FIFO arrival sequence (older timestamp wins).
module priority_arbiter (
    input  logic        clk,
    input  logic        rst_n,
    input  logic        req1_pending,
    input  logic [1:0]  req1_prio,     // 3=HIGH, 2=MED, 1=LOW
    input  logic [15:0] req1_seq,
    input  logic        req2_pending,
    input  logic [1:0]  req2_prio,
    input  logic [15:0] req2_seq,
    input  logic        grant_ack,
    output logic        grant_valid,
    output logic        grant_slave,   // 0 = Arduino 1, 1 = Arduino 2
    output logic [1:0]  granted_prio
);
    always_ff @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            grant_valid  <= 1'b0;
            grant_slave  <= 1'b0;
            granted_prio <= 2'd0;
        end else if (grant_ack) begin
            grant_valid <= 1'b0;
        end else if (!grant_valid) begin
            if (req1_pending && !req2_pending) begin
                grant_valid  <= 1'b1;
                grant_slave  <= 1'b0;
                granted_prio <= req1_prio;
            end else if (!req1_pending && req2_pending) begin
                grant_valid  <= 1'b1;
                grant_slave  <= 1'b1;
                granted_prio <= req2_prio;
            end else if (req1_pending && req2_pending) begin
                if (req1_prio > req2_prio) begin
                    grant_valid  <= 1'b1;
                    grant_slave  <= 1'b0;
                    granted_prio <= req1_prio;
                end else if (req2_prio > req1_prio) begin
                    grant_valid  <= 1'b1;
                    grant_slave  <= 1'b1;
                    granted_prio <= req2_prio;
                end else if (req1_seq <= req2_seq) begin
                    grant_valid  <= 1'b1;
                    grant_slave  <= 1'b0;
                    granted_prio <= req1_prio;
                end else begin
                    grant_valid  <= 1'b1;
                    grant_slave  <= 1'b1;
                    granted_prio <= req2_prio;
                end
            end
        end
    end
endmodule
