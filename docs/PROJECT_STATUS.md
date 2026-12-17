# Active development checkpoint

Updated 2026-12-17 20:26 Asia/Singapore. User authorized up to 24h and requested delivery tomorrow, with engineering/circuits/computing emphasis. This remains an active development preview.

## Environment

Project: `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`. New Git repository on main. No applicable AGENTS.md; no agents spawned. Prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin` to PATH for Node24 (system default Node18/npm9 is too old). `npx npm@11 install` was needed initially. Python3.12 dev venv is `native/.venv` (created using --copies on NTFS). Never stage .work, runtimes, venv, node_modules or release artifacts.

## Implemented

Original Electron45/React19/TypeScript application and generated branding. Six pages: Workspace, Literature, Research lab, Artifacts, Monitors, Settings. English default, Chinese/Japanese/German/Spanish/French common navigation, primary actions and workflow translations; technical configuration partly English.

Provider/API/local/CLI adapters, model discovery, bounded one-action loop, review/workspace/session modes, versioned workspace and provenance, sandboxed independent browser, primary desktop observation/native input/annotations, Crossref/arXiv with year filters, stable BibTeX keys, PDF retrieval/text reading, CSV linear/log plots, image API, seven engineering recipes, log/screen monitors, VAD/API/local Whisper speech and cancellation, authenticated MCP server/client with local nested forms and installed OpenDyv bridge preset. See README and architecture for exact scope. No proprietary Skydive engine or account token extraction.

## Evidence so far

- 34 unit/integration checks passed including real ngspice42 and Jupyter; a new real KiCad9.0.9 DRC integration also passed. One combined KiCad run omitted RA_NGSPICE and failed its ngspice setup (not code); final engineering run must set all overrides.
- 14 Electron E2E scenarios passed against source production build. The **same 14 passed against the actual Linux unpacked release with Chromium sandbox enabled**, including native input, PDF helper, independent browser, MCP gates/forms, global emergency shortcut, voice request cancellation, capture excluding the assistant, real local Whisper and shutdown. Added localization persistence test is being finalized (select accessible label fixed; rebuild needed).
- Actual installed Codex CLI0.163.0-alpha.10.2, using existing login normally, passed a READY contract and an actual netlist-read -> ideal RC cutoff workflow. Evidence `docs/validation/live-codex-rc.json`: ~29.6s, 1kohm/100nF ->1591.55Hz, correctly marked calculated/not measured. No Claude installation or Chinese/cloud model account tested. Other protocol tests use deterministic fixtures.
- Live Crossref metadata worked. arXiv Atom parsing/date/PDF fields fixture-tested; live endpoint check pending. Stable citation keys and publication date handling tested.
- Real ngspice RC81rows, 1kHz gain~-1.44507dB; log `docs/validation/ngspice-rc-baseline.log`. Real Jupyter separate-output execution. Real local Whisper tiny CPU/int8; pinned av>=14,<17 for faster-whisper1.2.1 compatibility. No physical microphone/device validation yet.
- Linux native helper `native-bin/linux-x64/ra-native` ~35MB, original ctypes X11/XTEST, pypdf; excludes PyAutoGUI and Python Xlib on Linux. Tested fractional/offset host geometry and isolated DPI2 desktop.
- Linux AppImage167MB and Debian141MB built; unpacked release tested. They predate latest localization/one speech-pipe handler and newest docs, so rebuild before final delivery. Debian metadata points to bundled local getting-started documentation, no fictional public website.
- Windows portable zip176MB cross-built earlier, needs latest rebuild. Embedded official CPython3.14.11 x64 (~41MB) assembled with verified published SHA and pinned input/PDF dependencies. `native-runtime/windows-x64/RUNTIME_PROVENANCE.json`. No Windows executable run on Linux. Native helper platform directories prevent packaging a Linux ELF into Windows/macOS.
- npm audit production report0 advisories. Full npm audit had reached0 before recent metadata-only changes. Original dependency notices in docs/licenses and THIRD_PARTY_NOTICES.md; preserved legally required original texts (.gitattributes excludes whitespace normalization/checks there).

## Remaining priorities

1. Rebuild UI and verify new localization persistence; inspect other pages at common desktop sizes. Check cancellation/focus usability as needed, without repeating passed checks unnecessarily.
2. Improve engineering workflows where useful: actual KiCad/HDL checks, parameter investigation/reproducibility, broader engineering-software guidance. Do not present screen-only commercial software assistance as native integration.
3. Update VALIDATION/PLATFORMS with final exact evidence, source setup/test fixtures and release metadata. Add checksum/source archives and readable release handoff. Fix stale claims about no real CLI usage and test-only sandbox limits.
4. Rebuild Linux AppImage/deb and Windows zip/NSIS after source stabilization. Inspect native helper/resource paths and package notices. Actual Windows/macOS microphone/DPI/TCC remain unverified; CI matrix is configured but not run remotely.
5. Stage/check/commit checkpoints; preserve legally required notices. Reference CSV516 records is curated research, not a guarantee of all GitHub repositories.

## Tomorrow delivery

One-shot heartbeat `open-skydive-ra` is ACTIVE for 2026-12-18 18:00 Asia/Singapore (`FREQ=DAILY;BYHOUR=18;BYMINUTE=0;BYSECOND=0;COUNT=1`), current chat. Prompt reads this checkpoint and finishes real validation/packages/checksums before delivery, then disables that follow-up. User was told computer/Codex must remain running. Keep the persistent goal active until the intended work is actually complete; do not mark it complete merely for a checkpoint.
