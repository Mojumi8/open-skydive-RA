# Engineering software integration map

Research snapshot: 2026-12-17. Priority follows the requested circuits/computing focus. “Documented interface” means an interface exists upstream; it does not mean this application has implemented or validated it. Commercial software, licenses, scientific models and hardware drivers are supplied by the researcher.

## Implemented structured workflows

| Software | Research work | Current implementation and evidence |
|---|---|---|
| ngspice | AC/transient analysis, operating points, parameter investigations | Reviewed batch recipe; real-valued `.print` tables become CSV without model transcription; original logs, input hashes and data provenance. Real RC and relative-include checks passed. [Control language](https://ngspice.sourceforge.io/ngspice-control-language-tutorial.html) |
| KiCad | PCB DRC, schematic ERC, SPICE netlists | Three fixed CLI recipes; reports are separate. Actual DRC/ERC/SPICE-export paths checked using installed KiCad9.0.9 and its Arduino_Uno template fixture; validate simulation-model mappings on the researcher’s own schematic. [CLI documentation](https://docs.kicad.org/10.0/en/cli/cli.html) |
| Jupyter / Python | Algorithm reproduction, analysis, parameter comparisons, publication-figure code | Reviewed execution into a separate notebook; actual execution tested. Researchers provide their project environment and dependencies. [Execution documentation](https://nbconvert.readthedocs.io/en/stable/execute_api.html) |
| pytest | Research-code regression checks and numerical reference checks | Fixed selected-file recipe. Tests are code and require review. [Usage](https://docs.pytest.org/en/stable/how-to/usage.html) |
| Icarus Verilog | Verilog/SystemVerilog compile checks | Fixed compiler recipe produces a separate `.vvp` artifact. Compiler/simulation availability is checked explicitly. [Command flags](https://steveicarus.github.io/iverilog/usage/command_line_flags.html) |

The Research lab checks the installed tools using bounded version probes. Availability of a program does not establish that a research design is valid or that every optional package is installed.

## Other engineering environments

| Environment | Useful RA tasks | Documented upstream interface | Support in this preview |
|---|---|---|---|
| LTspice | Explain analog topologies, investigate convergence, compare AC/noise/transient plots | Official schematic/simulation/waveform environment; current downloads list Windows/macOS. [Analog Devices](https://www.analog.com/en/resources/design-tools-and-calculators/ltspice-simulator.html) | Desktop observation/annotations; reviewed script/netlist preparation. No dedicated `.raw` parser or validated LTspice runner. |
| MATLAB / Simulink | DSP/control algorithms, parameter studies, figures and reproducibility scripts | MATLAB `-batch` provides noninteractive execution and process exit status. [MathWorks](https://www.mathworks.com/help/matlab/ref/matlabwindows.html) | Script preparation and desktop assistance. No dedicated MATLAB/Simulink adapter or license check. |
| GNU Octave | Open numerical workflows and portable `.m` analyses | Command-line interpreter and scripts. [GNU manual](https://docs.octave.org/octave) | Script preparation; no dedicated runner. Compatibility with a MATLAB script must be checked. |
| openEMS | RF structures, filters, antennas, mesh/convergence studies | Python and Octave/MATLAB interfaces, documented port and postprocessing workflows. [Documentation](https://docs.openems.de/en/latest/) | Notebook/script preparation and output-data analysis; no native solver adapter. |
| scikit-rf | Touchstone/S-parameter analysis, network comparisons | Python `Network` data model. [API](https://scikit-rf-official.readthedocs.io/en/stable/skrf/generated/skrf.network.Network.html) | Can prepare a reviewed notebook for the researcher’s environment. No direct Touchstone importer in the app. |
| COMSOL | Multiphysics studies, bounded sweeps, comparing solver logs and probe tables | Batch input/output models, study selection and parameter files. [COMSOL knowledge base](https://www.comsol.com/support/knowledgebase/1250) | Desktop/log assistance and script preparation; no validated COMSOL adapter. |
| Ansys Mechanical | Model inspection, result interpretation, repeatable analyses | PyMechanical embedding mode and remote gRPC sessions. [PyMechanical](https://mechanical.docs.pyansys.com/version/stable/getting_started/index.html) | Desktop assistance; no PyMechanical connection is started automatically. |
| FreeCAD | Parametric CAD investigation, geometry checks, macro preparation | Built-in Python console and macros. [Official scripting guide](https://github.com/FreeCAD/FreeCAD-documentation/blob/main/wiki/FreeCAD_Scripting_Basics.md) | Desktop assistance and reviewed macro preparation; no dedicated geometry kernel integration. |
| OpenFOAM | Case dictionaries, residual/log monitoring, mesh and solver investigations | Case files, solver/utilities and postprocessing workflows. [User guide](https://www.openfoam.com/documentation/user-guide) | File/log/desktop assistance; no automatic MPI/job submission. |
| PyVISA / SCPI | Instrument identification, measurement acquisition plans | Resource manager and instrument query/write interfaces. [Communication guide](https://pyvisa.readthedocs.io/en/latest/introduction/communication.html) | **No direct instrument-control adapter.** Prepare a bounded device-specific plan first; logs/CSV can already be analyzed. |
| QCoDeS | Parameterized measurements, experiment datasets, provenance | Parameter objects and a `Measurement`/DataSet workflow. [Dataset example](https://microsoft.github.io/Qcodes/examples/DataSet/Performing-measurements-using-qcodes-parameters-and-dataset.html) | Read exported files and prepare notebooks. No connection to live hardware or an existing database by default. |
| PyMeasure | Reusable instrument procedures with physical units | Instrument classes with interchangeable communication backends. [Introduction](https://pymeasure.readthedocs.io/en/latest/introduction.html) | Candidate for a future explicit instrument integration; not bundled or automatically executed. |

Cadence/Virtuoso, ADS, LabVIEW and Origin remain generic desktop/script-assistance targets. Version-specific or licensed interfaces need separate validation before adding a dedicated adapter. No generic screen controller is labeled as a native integration.

## Research tasks to prioritize

1. **Circuit baseline and sweep:** inspect the input and assumptions, run a baseline, compare actual tables with units, propose a bounded parameter variation, retain each input/output/hash. Check model validity and convergence before optimizing a nominal metric.
2. **Computational reproduction:** inspect environment/data availability, choose a small run, preserve notebook outputs and errors, distinguish dataset/test changes from improvements.
3. **Engineering literature map:** preserve DOI/arXiv ID, venue/year/author metadata, compare topology and evaluation conditions, label new ideas as hypotheses and perform a novelty check.
4. **Experiment monitoring:** choose a log or shared screen and a specific goal; monitor significant changes while the assistant is idle. A desktop monitor pauses while the assistant window has focus to avoid observing its own replies.
5. **Scientific communication:** use actual data for figures; for multi-panel/statistical figures prepare a reproducible notebook and review its dependencies. Conceptual generated illustrations are labeled, with prompts/model/source recorded.

A future hardware adapter should name the instrument, permitted read/write operations, parameter bounds, stop behavior and recovery procedure, then be validated with a simulator before a physical device. That design work is separate from the current desktop assistant.
