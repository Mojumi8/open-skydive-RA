// open-skydive-RA example: synchronous 4-bit counter, simulation/compile input.
module counter (
  input logic clk,
  input logic reset,
  output logic [3:0] count
);
  always_ff @(posedge clk) begin
    if (reset) count <= 4'd0;
    else count <= count + 4'd1;
  end
endmodule
