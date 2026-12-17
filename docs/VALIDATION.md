# Validation record

This file is being finalized during active development. It records evidence, not a blanket compatibility guarantee. Date: 2026-12-17.

## Actual development-host evidence

- Production TypeScript/Vite/Electron builds succeeded repeatedly as implementation changes landed.
- A 2x-DPI Xvfb run (`3200x2000`, X11) passed **10 Electron end-to-end scenarios**: navigation/assets; actual model-wire fixture to real file/review/artifact; decline/stop; CSV plot/provenance; native screenshot/click/Unicode paste/clipboard restore/annotation; independent-browser input without moving the OS cursor; MCP server local review; external MCP nested confirmation form; real local Whisper audio through IPC; graceful shutdown.
- Unit/integration suite reached **26 passing checks**, including real ngspice and Jupyter execution. Subsequent tests for new features must be included in the final test count.
- Direct local Whisper tiny CPU/int8 transcription succeeded on a real speech fixture. PyAV19 incompatibility was reproduced and addressed with the optional-voice dependency constraint `av>=14,<17`.
- Native PDF extraction through the bundled helper returned the expected text and page count from a generated text-PDF fixture.
- Live Crossref HTTPS metadata retrieval returned HTTP200 and real title/DOI metadata. No cloud model API key or paid-model inference was used in validation.
- ngspice42 executed the RC low-pass netlist with 81 frequency rows. Its 1kHz gain matched the analytic reference to the recorded precision. See the raw [baseline log](validation/ngspice-rc-baseline.log) and simulator CSV in `examples/data/`.
- Jupyter executed a notebook into a separate result and preserved its input, verified by integration test.
- Initial Linux AppImage build succeeded. It predates later changes and must be rebuilt for final delivery.
- npm audit reached zero known advisories after targeted dependency overrides; dependency/packaging changes require a final check.

## Boundaries

Model/provider tests primarily use deterministic fixture endpoints. They establish request/response contracts and real tool execution, not the accuracy of every external model’s planning. CLI proposal tests use fixture executables and verify flags/stdin/cancellation contracts; they do not establish access to a paid Codex/Claude account.

The external MCP official-service bridge is implemented via the installed client’s stdio interface. Generic MCP tools and confirmation forms were exercised against a fixture. No real official-service account/session has been started.

The development host is Linux. Windows packaging and macOS CI/configuration are separate evidence categories; native microphone/TCC/DPI behavior must be checked on those systems. Linux automated Electron tests explicitly use `--no-sandbox` inside isolated Xvfb; this does not validate a target machine’s Chromium sandbox policy. Real hardware instrument control, scanned-PDF OCR and native Wayland input are not implemented.
