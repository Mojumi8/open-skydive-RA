# Final development checkpoint — ready for delivery

Updated 2026-12-18, Asia/Singapore. The authorized development and validation are complete for open-skydive-RA 0.1.0. Final handoff is [DELIVERY.md](DELIVERY.md); installers/source and START_HERE are in `release/`. The user subsequently authorized publication as a public repository under Mojumi8: https://github.com/Mojumi8/open-skydive-RA . The v0.1.0 release identifies the frozen application build; default-branch documentation may be newer.

## Source and artifacts

Application build/source archive: **ac9f20fca7a44d8816437d239bfe203a06e30005**, clean at packaging. Linux and Windows app.asar metadata both identify that revision. Later commits record publication documentation, CI/test portability corrections and an unreleased Unix socket-path fallback discovered during macOS CI. The original installer/source hashes remain frozen; current main can contain newer fixes. Do not regenerate the source ZIP/manifest from a later docs-only HEAD and mislabel it as the original build.

- Linux AppImage: 174815339 bytes; Debian package: 146998796 bytes.
- Windows NSIS installer: 145567357 bytes; portable ZIP: 184405808 bytes.
- Exact build source ZIP: 4221365 bytes.
- Linux app.asar SHA-256: `bc40c1cb706c23b2ce2b823a1001dedc8a0baf53e541be7392c47b7a0345e9ac`.
- Windows app.asar SHA-256: `c1b79571bebb3fb58e55df6937d4eb4a7600f88010777cd6678fccb549464d04`.

All five SHA256SUMS entries were rechecked successfully after the final soak. The source archive remains the exact build commit, excluding development environments/caches. The release manifest records 33 static checks. Windows ZIP CRC and source ZIP CRC passed previously; neither archive changed afterward.

## Completed evidence

- 67 unit/integration checks across 17 files passed, all optional engineering flags enabled. All seven recipes ran actual ngspice42, KiCad9.0.9 DRC/ERC/SPICE export, Jupyter/nbconvert, pytest or Icarus12.0.
- The final Linux package passed 21 desktop E2E scenarios in46.0s, sandbox enabled, isolated Xvfb3200×2000/DPI2, forced Python ASCII environment. Includes Unicode native input/clipboard/annotations, independent browser beyond150 hidden controls, voice/local ASR, microphone stop/disconnect, MCP, folder/session isolation, privacy and shutdown.
- 200-task/400-fixture-call stress passed, 200 output files plus provenance, reload at600 retained events;115 mocked speech-reply dispatches past the cap and final scrolling passed. Physical speaker output was not tested.
- 16 page/size combinations checked at1440×960 and1100×720. `release/preview/packaged-workspace.png` is an actual final packaged UI screenshot.
- Real account-backed installed Codex RC workflow passed; actual Claude executable image/stream protocol passed against an isolated local SSE fixture without Claude account inference. Live Crossref/arXiv passed. Other providers and external services need their own account checks.
- Production npm audit returned0 known advisories; original dependency notices retained. No new dependencies were introduced afterward.

## Final exact-build soak — passed

Started 2026-12-17T16:13:49.298Z; finished 2026-12-18T04:13:51.265Z =2026-12-18 12:13:51SGT. **43,200,000ms real test duration,144 sequential observations,432 local fixture model calls,12 renderer reloads.** All144 text outputs and provenance SHA256 values were rechecked. Cadence gaps290129–300575ms; maximum retained events600. Raw report and post-run audit are in both release/ and docs/validation/ as soak-result.json and soak-audit.json. This is isolated local protocol/actual file-tool reliability evidence, not continuous remote-model or physical-device evidence.

Supervisor `open-skydive-ra-soak-final-ac9f20f.scope` is inactive/dead; launcher214999 and harness215014 are gone. No running test daemon or sleep inhibitor remains from the run. The earlier intentionally stopped3924d7b baseline and ac9f20f managed foreground exit143 are preserved as interrupted, never counted as12h passes. A standalone user service also failed before validation due to the host Chromium sandbox configuration; the successful user scope inherited the already-tested development-session AppArmor context. No global policy was changed.

Debian application-scoped profile parsed successfully using `apparmor_parser --skip-kernel-load --skip-cache`, without loading policy/installing the package. Recommend normal .deb installation on this Ubuntu host. Actual installation was not performed.

## Product and verification boundaries

Original Electron45/React19/TypeScript app, six pages and AI-generated assets. Default English; Chinese/Japanese/German/Spanish/French common UI/workflows, some technical settings English. Model APIs/local/Chinese presets/CLI, bounded reviewable loop, research-browser independent input, shared primary desktop/annotations, literature/PDF/BibTeX, seven engineering recipes, real-data plots/conceptual image API, monitors, VAD/local or API speech, sessions and authenticated MCP are implemented.

No proprietary Skydive core was available or copied. The native desktop shares the OS pointer; the built-in research browser has independent input. The Linux external private-desktop client preset was not connected to a real account. No native Wayland input, scanned-PDF OCR, physical instrument/VISA adapter, dedicated commercial engineering adapter or full-duplex speech-model streaming.

Linux native/package execution was tested in the development context. Windows unsigned packages were cross-built/static-checked, not natively run. macOS source, entitlements and CI matrix are prepared, but no native build/sign/notarization or remote CI run occurred. Physical microphone/speaker, commercial model accounts, hardware and real official-service sessions remain unverified.

Reference catalog:516 curated repository records, including191 unclassified and152 without a recorded license. It is not516 vetted open-source alternatives or a guaranteed exhaustive GitHub listing. Required dependency licenses are intentionally retained.

## Follow-up state

One-shot delivery follow-up `open-skydive-ra` is **PAUSED** after the final audit, to avoid a duplicate18:00SGT delivery. Goal should be marked complete only with the actual final handoff. No user-requested work remains beyond delivering the prepared result; additional native Windows/macOS checks were explicitly left for the user's later systems.

Development environment: project `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`; Node24 runtime prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin`, npm10+. Optional voice venv native/.venv (Python3.12, --copies on NTFS). No AGENTS.md, no agents spawned. Never stage release/.work/models/venvs/node_modules. Use per-command Git identity rather than global changes.

Post-publication status / 发布后检查：[Public repository and hosted CI](PUBLISHING.md)。Linux/macOS hosted builds passed; Windows has one remaining MCP stdio test failure. These later results do not change the frozen installer hashes.
