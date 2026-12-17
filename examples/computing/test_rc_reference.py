"""Small analytic reference check for the example RC circuit, not a simulator test."""
import math

def test_cutoff_gain():
    resistance,capacitance=1000.0,100e-9
    cutoff=1/(2*math.pi*resistance*capacitance)
    magnitude=1/math.sqrt(1+(2*math.pi*cutoff*resistance*capacitance)**2)
    assert abs(20*math.log10(magnitude)+3.0102999566)<1e-8
