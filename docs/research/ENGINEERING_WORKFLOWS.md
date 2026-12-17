# Engineering research workflows and integration choices

Research date: 2026-12-17. Structured adapters are preferred where documented; the assistant can observe a shared desktop for GUI-only software. A recipe in this repository is an implementation, not a claim that the external program has been validated on every platform.

| Area | Common work | First implementation | Evidence / interface |
|---|---|---|---|
| Analog / mixed signal | Netlist inspection, operating points, AC/transient checks, parameter sweeps, convergence investigation | ngspice batch recipe, log monitoring, CSV plots; plans show current/proposed parameter and rollback before changes | [ngspice control tutorial](https://ngspice.sourceforge.io/ngspice-control-language-tutorial.html) |
| PCB / schematics | ERC, DRC, netlist extraction, comparing reports | KiCad CLI recipes, reports kept separately; no implicit board rewrite | [KiCad 10 CLI](https://docs.kicad.org/10.0/en/cli/cli.html) |
| Digital logic | HDL syntax/compile checks, simulation artifact preparation | Icarus Verilog compile recipe; simulation execution is an explicit future recipe | [Icarus command-line flags](https://steveicarus.github.io/iverilog/usage/command_line_flags.html) |
| Computing / ML | Code reproduction, ablations, notebook execution, log inspection | Notebook execution into a new output, pytest recipe, file monitors and literature-assisted planning | [nbconvert execution](https://nbconvert.readthedocs.io/en/stable/execute_api.html), [pytest usage](https://docs.pytest.org/en/stable/how-to/usage.html) |
| Measurement / controls | Watch new measurements, detect anomalous trends, document experimental conditions | File/screen change monitors, actual-data plots and versioned notes; no hardware-driving/VISA adapter yet | Device-specific interfaces need a separately bounded integration |
| Scientific communication | Literature review, citation collection, results figures, research hypotheses | Crossref/arXiv metadata, BibTeX exports, SVG from CSV, optional image API for clearly labeled conceptual art | [Crossref REST](https://www.crossref.org/documentation/retrieve-metadata/rest-api/), [arXiv API](https://info.arxiv.org/help/api/user-manual.html) |
| Other engineering software | MATLAB/Simulink, LTspice, Cadence/Virtuoso, ADS, COMSOL, ANSYS, LabVIEW, Origin | Screen assistance only in this version; generated scripts can be reviewed and exported, but there are no dedicated validated adapters | Do not label a generic screen controller as a native integration |

See the [expanded engineering software map](ENGINEERING_SOFTWARE.md) for upstream interfaces and implementation boundaries.

## Practical workflows to validate

1. **RC filter investigation:** inspect a netlist -> explain R/C and cutoff assumptions -> run baseline with ngspice -> inspect actual output -> prepare a bounded sweep -> compare data with units -> write a reproducibility note. Retain the original input.
2. **PCB review:** inspect workspace file names -> run KiCad DRC/ERC on the chosen board/schematic -> parse the report -> prioritize real violations -> annotate the relevant on-screen region if shared. Never claim a PCB is fabrication-ready solely from a DRC result.
3. **Low-noise amplifier literature map:** query real sources -> save DOI/arXiv IDs -> compare topology, noise/power/bandwidth claims and evidence -> identify missing evaluations -> mark proposed research directions as hypotheses requiring novelty checks.
4. **ML reproduction:** inspect requirements/README/notebook -> note dataset/checkpoint availability -> propose a small smoke experiment -> run a reviewed notebook/test -> retain stdout, stderr, exit status and parameters -> compare actual results, including failures.
5. **Training / instrument log monitor:** choose a specific log and an instruction -> prime baseline -> detect later changes -> summarize only when idle -> propose a bounded follow-up. No implicit arbitrary shell execution or unattended physical equipment control.

## Platform distinction

The research browser has its own input dispatch and cursor and can work without moving the system pointer. Native desktop input shares the OS pointer and needs OS permissions. Linux native input targets X11; Wayland users can use the built-in research browser and OS-mediated screen capture where available.
