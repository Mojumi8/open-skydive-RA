# Active development checkpoint

Updated 2026-12-17 21:57 Asia/Singapore. User authorized up to 24h and requested delivery tomorrow, with engineering/circuits/computing emphasis. This remains an active development preview.

## Environment

Project: `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`. New Git repository on main. No applicable AGENTS.md; no agents spawned. Prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin` to PATH for Node24 (system default Node18/npm9 is too old). `npx npm@11 install` was needed initially. Python3.12 dev venv is `native/.venv` (created using --copies on NTFS). Never stage .work, runtimes, venv, node_modules or release artifacts.

## Implemented

Original Electron45/React19/TypeScript application and generated branding. Six pages: Workspace, Literature, Research lab, Artifacts, Monitors, Settings. English default, Chinese/Japanese/German/Spanish/French common navigation, primary actions and workflow translations; technical configuration partly English.

Provider/API/local/CLI adapters, model discovery, bounded one-action loop, review/workspace/session modes, versioned workspace and provenance, sandboxed independent browser, primary desktop observation/native input/annotations, Crossref/arXiv with year filters, stable BibTeX keys, PDF retrieval/text reading, CSV linear/log plots, image API, seven engineering recipes, log/screen monitors, VAD/API/local Whisper speech and cancellation, authenticated MCP server/client with local nested forms and installed OpenDyv bridge preset. See README and architecture for exact scope. No proprietary Skydive engine or account token extraction.

## Evidence so far

- Source production build/typecheck pass. Unit/integration suite has expanded to 60 passing checks across14 files with all engineering overrides, including all seven real recipe paths (KiCad DRC/ERC/export, ngspice, Jupyter, pytest, Icarus). Real ngspice42, KiCad9.0.9 DRC, Jupyter and Icarus12.0 compile all exercised.
- Full source E2E19 checks passed at2×DPI with sandbox, English/Mandarin/local VAD flags and forced Python ASCII environment. Actual unpacked Linux release previously passed14 E2E with Chromium sandbox enabled; those artifacts are now stale.
- New simulated-microphone E2E passed against latest source (21:35): global voice toggle reopens collapsed panel, real VAD + tiny Whisper continues while app hidden, emergency Stop works after panel collapsed again, visible microphone badge clears. No physical microphone tested.
- Actual installed Codex0.163.0-alpha.10.2 used existing login and passed real netlist reading -> ideal RC cutoff1591.55Hz. Evidence docs/validation/live-codex-rc.json. Vendor Claude2.1.351 passed actual stream-json image protocol against isolated local Anthropic fixture; no Claude account used. Chinese/cloud model APIs untested with real accounts.
- Live Crossref and arXiv literature requests passed, docs/validation/live-literature.json. Structured author/venue/page metadata and BibTeX, proper error feeds and arXiv3.1s request spacing added.
- Repeated-session stress200 sequential tasks,400 local fixture model calls,200 notes + provenance, bounded600 events, reload passed. Latest report .work/validation/repeated-session.json (~15.4s; memory metrics not a formal benchmark). Copy final report into docs/validation.
- Real Whisper English tiny and Mandarin small CPU/int8 tested. Mandarin vocabulary hint corrected a proper noun in the one public fixture. Vocabulary UI/API/local wiring and real Mandarin IPC check passed. Reproducible scripts/prepare-voice-fixtures.py verifies both public audio SHA values and converts English FLAC to WAV with PyAV; clips are never shipped. av>=14,<17 pin retained. No physical mic claim.
- Added model history/write payload bounds, action result identity retention, paged workspace browsing, recipe log -> CSV with hashes, software diagnostics, UTF8 helper protocol, annotation freshness/display guards, cached-frame invalidation on sharing off, secrets pruning/state recovery copies.
- Linux helper35MB built with native X11/XTEST and pypdf, excludes PyAutoGUI/Xlib; rebuilt after latest Python prompt change. Windows official CPython3.14.11 embedded runtime assembled with verified SHA and pinned input/PDF libraries. No Windows binary executed.
- Linux AppImage167MB/deb141MB and unpacked build exist, stale. Windows NSIS139MB and zip176MB cross-build succeeded; stale. Linux-to-Windows NSIS uses original scripts/nsis-linux.cjs preloader + builder26.18.1 UninstallerReader (version/executable checks), no Wine execution required. macOS native build/signing not performed.
- npm production audit previously0. NPM208 component records,103 original notice texts,0 missing. Native14 records; original Python licenses retained. Fixed notice collector that incorrectly included Python code/pyc from packaging/licenses; working tree removes8 such files. Preserve all actual legal notices.

## Remaining priorities

1. Session history implemented and tested: local archives/index, New session preservation, matching-folder restore without action replay, folder-context isolation, serialization lock blocking concurrent tasks. Two store checks, one agent race check and one complete UI/IPC scenario added. Settings changes clear cached observations and refresh artifacts when the folder changes.
2. VALIDATION/PLATFORMS/README/getting-started/architecture rewritten for current evidence, glibc2.39, Windows NSIS cross-build, actual Codex vs Claude fixture, vocabulary, privacy and history. Add final refreshed-package results to release manifest after running them. Source fixture env RA_LIVE_CODEX expects an executable path, not1.
3. Native helper rebuilt. All60 unit/integration checks passed21:44;19 source E2E passed21:42. Production npm audit0. 12-page/size visual walkthrough passed (1440×960 and1100×720); inspected Workspace, compact Settings and Research lab screenshots, no horizontal overflow. Scripts/capture-preview.mjs and verify-release.mjs are original added tools.
4. Source checkpoint83fb26a committed. Refreshed Linux and Windows packages built and static33 checks passed; Linux packaged19 E2E passed48s. A later monitor startup race was found and fixed; rebuild once more from the final clean source commit. Then refresh Linux AppImage/deb and Windows NSIS/zip, run Linux packaged regression, inspect platform runtimes/examples/docs/notices, generate source archive/checksums/release manifest. Final package script checks are static for Windows, not execution. Never ship .work, account fixtures, models, venv, caches, development dependencies.
5. Actual Windows/macOS microphone/DPI/TCC remain unverified; CI matrix configured but not run remotely. Manual independent-browser login window is not implemented. Reference CSV516 is curated research, not all GitHub repositories. Do not broaden scope merely to fill24h; finish concrete release and review evidence carefully.

## Cadenced soak plan

New scripts/validate-soak.mjs does a true wall-clock file-monitor -> actual read -> versioned write -> verify loop against a local protocol fixture, sandboxed/hidden app, periodic renderer reload and memory/event samples. No cloud account or physical control. First72-second smoke passed3 observations. Revised event-listener sampling and renderer-reload smoke is running. After final packaging, launch12h with5min cadence against the exact final Linux executable, output .work/validation/soak.json and log. Record PID/session here. Do not label an in-progress run as passed. .work/STOP_SOAK is an explicit stop marker. Tomorrow attach actual result and source/archive/checksum evidence.

## Tomorrow delivery

One-shot heartbeat `open-skydive-ra` is ACTIVE for 2026-12-18 18:00 Asia/Singapore (`FREQ=DAILY;BYHOUR=18;BYMINUTE=0;BYSECOND=0;COUNT=1`), current chat. Prompt reads this checkpoint and finishes real validation/packages/checksums before delivery, then disables that follow-up. User was told computer/Codex must remain running. Keep the persistent goal active until the intended work is actually complete; do not mark it complete merely for a checkpoint.
