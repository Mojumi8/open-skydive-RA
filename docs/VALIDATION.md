# Validation record

Development preview 0.1.0. Evidence recorded 2026-12-17 on Linux x64, Ubuntu 24.04/glibc 2.39, X11. This distinguishes actual execution, protocol fixtures, cross-builds and unverified systems.

## Application and engineering checks

- Production TypeScript/Vite/Electron build and typecheck passed.
- **67 unit/integration checks passed across 17 files** with the optional real engineering flags enabled. Actual programs: ngspice 42, KiCad 9.0.9, Jupyter/nbconvert, pytest and Icarus Verilog 12.0. The KiCad checks use the locally installed Arduino_Uno template as an execution fixture; passing a runner test does not establish an electrically valid design. All seven recipe paths were exercised, with actual exit codes and separate outputs.
- **21 desktop end-to-end scenarios passed** against the production source build in Xvfb 3200×2000 at 2× scale, with the Chromium sandbox explicitly enabled and absence of `--no-sandbox` asserted. Coverage: navigation/original assets; language persistence; real model-wire fixture -> reviewed workspace write; decline/stop; actual CSV plots; native screenshot/click/Unicode paste/clipboard restoration/annotations; independent-browser input without moving the OS pointer; MCP schemas and approval gates; external nested confirmation; Unicode-named PDF extraction; speech cancellation; global stop/reset; assistant exclusion from captures; English and Mandarin local ASR; archived-session/folder isolation/restore without replay; cached-frame privacy; graceful shutdown; private-desktop preset persistence without starting an engine; hidden-window simulated-microphone VAD and emergency stop with the panel collapsed; microphone-disconnection cleanup.
- An earlier unpacked Linux release passed 14 desktop E2E scenarios with the sandbox enabled. A refreshed Linux unpacked package also passed all19 scenarios in48seconds. Package-specific hashes/build revisions are recorded separately in release-manifest.json; later changes require a fresh build, and a monitor dispatch correction is being separately soak-checked.
- Native input was tested at DPI1/DPI2 and checked against the development host’s offset/fractional primary-monitor geometry. Only the primary display is controlled.
- Real ngspice RC simulation produced 81 frequency rows and approximately −1.44507 dB at 1 kHz. [Raw log](validation/ngspice-rc-baseline.log), simulator CSV and provenance are retained. Data extraction parses real-valued tables directly, including repeated page headers; it does not ask a model to transcribe results.
- Jupyter writes a separate executed notebook; source inputs remain unchanged. Relative SPICE includes, KiCad report/export output, HDL compilation and the original analytic pytest example were checked.
- A repeated-session stress run completed 200 sequential tasks, 400 local fixture model calls and 200 note outputs plus provenance, then reloaded successfully with bounded 600 audit events. The updated stress check also verified 115 UI speech-reply dispatches after reaching that limit, plus final conversation scroll position. Browser speech output was replaced by a test recorder; speaker hardware was not exercised. [Report](validation/repeated-session.json). This is a short bounded stress check, not an overnight test or formal memory benchmark; process working-set sums include shared pages.
- Production npm audit returned 0 known advisories. NPM 208 component records and 103 original notice texts, with 0 missing notices, were collected; native/runtime original notices are indexed separately.

## Live services and coding agents

- Actual installed **Codex CLI 0.163.0-alpha.10.2** used its existing signed-in account normally. It passed a READY contract and an actual netlist-read -> ideal RC cutoff workflow: 1 kohm/100 nF -> 1591.55 Hz, labeled calculated rather than measured. [Evidence](validation/live-codex-rc.json). This did use account-backed inference.
- Actual vendor **Claude CLI 2.1.351** passed structured stream-json screenshot input and result parsing against an isolated local Anthropic-compatible SSE fixture. [Evidence](validation/claude-cli-protocol.json). No Claude account or paid Claude inference was used. Fixture and invocation-contract coverage do not establish every model/account’s behavior.
- Live Crossref and arXiv metadata requests succeeded for a bounded low-noise-amplifier search. [Report](validation/live-literature.json). DOI/title/year/venue/PDF metadata, publication types, structured names, date bounds, citation keys and BibTeX are tested. Metadata availability does not establish paper quality or novelty.
- Other model/provider tests use deterministic local fixtures. Chinese/cloud model presets are editable integrations, not evidence of successful billing/account access.
- Generic external MCP discovery, local approval and nested form elicitation passed. No real OpenDyv/official-service session was started.

## Speech evidence

Real English audio passed tiny Whisper CPU/int8 through desktop IPC and through Chromium’s simulated microphone -> VAD -> local worker while the app was hidden. Stopping with the assistant panel collapsed also stopped capture. This did **not** test a physical microphone, noisy laboratory, echo cancellation quality or every audio device.

One public Mandarin fixture passed small Whisper CPU/int8 through IPC with an explicit vocabulary hint. [Recorded transcript](validation/mandarin-speech.json). The hint improved a proper noun in this fixture; no general accuracy claim follows. Optional speech dependencies pin `av>=14,<17` because PyAV 19 is incompatible with faster-whisper 1.2.1’s `metadata_errors` argument.

Fixtures are downloaded only into ignored `.work/voice-check`, never shipped. Sources: [Whisper test audio](https://github.com/openai/whisper/tree/main/tests), [FunASR public example](https://github.com/modelscope/FunASR/blob/main/README.md). The preparation script checks fixed SHA-256 values and uses PyAV for WAV conversion. Speech model weights download on first use unless cached or provided as a local CTranslate2 model folder.

## Reproduce

Use Node 24/npm 10+, the optional Python 3.12 voice environment and installed external programs. On Windows use `native/.venv/Scripts/python.exe` instead of the Unix Python path. Run native-input automation only in an isolated desktop.

```bash
npm ci
npm run native:setup -- --voice
native/.venv/bin/python scripts/prepare-voice-fixtures.py
npm run build
RA_RUN_ENGINEERING=1 npm test
xvfb-run -a -s '-screen 0 3200x2000x24' env \
  RA_NATIVE_TEST=1 RA_DPI_SCALE=2 RA_REQUIRE_SANDBOX=1 \
  RA_VOICE_TEST=1 RA_MANDARIN_TEST=1 RA_MICROPHONE_TEST=1 \
  XDG_SESSION_TYPE=x11 npm run test:e2e
```

For all 67 checks, provide `RA_KICAD_BOARD` and `RA_KICAD_SCHEMATIC` pointing to representative existing files, plus `RA_IVERILOG` if Icarus is not normally available. `RA_NGSPICE`, `RA_KICAD_CLI`, `RA_JUPYTER`, `RA_RESEARCH_PYTHON` and `RA_PYTHON` select custom installations. The development machine used locally unpacked ngspice/Icarus tools; they are not bundled. Without optional flags, integration tests are skipped honestly.

For packaged regression set `RA_ELECTRON_EXECUTABLE` to the actual unpacked Linux executable; optional ASR also needs `RA_PYTHON` pointing to the voice-enabled Python. `RA_USER_DATA` isolates app state for scripts. `scripts/validate-session.mjs` runs a sandboxed local-fixture stress check. `scripts/validate-soak.mjs` adds a real wall-clock, cadenced monitor/read/write check with periodic renderer reloads; its default12hours is an intended duration, not a completed test claim. `.work/STOP_SOAK` stops that harness. Evidence is in its JSON report, not inferred from the configuration. `npm run test:claude-protocol` requires an installed Claude executable (or `RA_CLAUDE_BINARY`) and uses no account. Account-backed Codex validation is explicit via `RA_LIVE_CODEX=/absolute/path/to/codex node scripts/validate-live-cli.mjs`.

## Platform and scope limits

Linux AppImage/deb and Windows x64 NSIS/zip have been produced. The Windows helper runtime is official CPython 3.14.11 with verified published SHA and matching native wheels; static packaging is separate from Windows execution. No Windows binary has run on this Linux host. macOS has source/entitlements/CI configuration, without a native build, signing or notarization run. The CI matrix is configured but has not been submitted to remote runners.

Windows/macOS microphone permissions, native input, mixed DPI, hotkeys and effective helper permissions still need native-host checks. The Linux helper baseline is glibc 2.39. Native Wayland input, direct hardware/VISA control, scanned-PDF OCR, dedicated commercial CAD/EDA adapters and full-duplex speech-model streaming are not implemented. No long-duration reliability or physical-instrument safety guarantee is implied.

## Build refresh after hardening

The first3924d7b cadence run was intentionally stopped after951054ms (four verified observations), not completed as a12h pass. Source hardening added Windows Python3.11/3.13 launcher fallback, microphone-loss and late browser-recognition cleanup, persisted action intent on cancellation, bounded-log UI reply updates, and an optional Linux private-desktop client preset. The final release must be rebuilt from the newer clean source and identified separately. See REQUIREMENTS_AUDIT.md and PROJECT_STATUS.md.

## Workspace and long-page boundary checks

Repeated PDF/image outputs now use versioned binary writes with matching provenance. Concurrent binary writes and an explicitly selected symlink root preserve correct relative paths; replaced/missing folders no longer prevent the app from opening. Settings reject non-folder roots before persisting and broadcast canonical settings to the renderer. The independent-browser fixture includes150 hidden controls ahead of its real input, verifying that visible controls are filtered before the result limit. Source67-check suite and full21-scenario regression are recorded in the checkpoint; final package evidence is separate.
