# Active development checkpoint

Updated 2026-12-17 21:57 Asia/Singapore. User authorized up to 24h and requested delivery tomorrow, with engineering/circuits/computing emphasis. This remains an active development preview.

## Environment

Project: `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`. New Git repository on main. No applicable AGENTS.md; no agents spawned. Prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin` to PATH for Node24 (system default Node18/npm9 is too old). `npx npm@11 install` was needed initially. Python3.12 dev venv is `native/.venv` (created using --copies on NTFS). Never stage .work, runtimes, venv, node_modules or release artifacts.

## Implemented

Original Electron45/React19/TypeScript application and generated branding. Six pages: Workspace, Literature, Research lab, Artifacts, Monitors, Settings. English default, Chinese/Japanese/German/Spanish/French common navigation, primary actions and workflow translations; technical configuration partly English.

Provider/API/local/CLI adapters, model discovery, bounded one-action loop, review/workspace/session modes, versioned workspace and provenance, sandboxed independent browser, primary desktop observation/native input/annotations, Crossref/arXiv with year filters, stable BibTeX keys, PDF retrieval/text reading, CSV linear/log plots, image API, seven engineering recipes, log/screen monitors, VAD/API/local Whisper speech and cancellation, authenticated MCP server/client with local nested forms and installed OpenDyv bridge preset. See README and architecture for exact scope. No proprietary Skydive engine or account token extraction.

## Final build checkpoint (2026-12-17 21:59 SGT)

**Application/source build commit:** `3924d7bb277de5431f59ca3fc367e0112517ad1b`. Source was clean at build. Later commits may contain operational documentation only; do not silently replace the source archive with another revision. If functional code changes, rebuild/revalidate the affected release.

-60 unit/integration checks across14 files passed, including actual ngspice42, KiCad9.0.9 DRC/ERC/SPICE export, Jupyter, pytest and Icarus12.0. No optional real engineering checks skipped in that final run.
-19 E2E scenarios passed against the **final Linux unpacked package** in43.8s: sandbox enabled/no no-sandbox switch, Xvfb3200×2000/DPI2, native input/Unicode/clipboard/annotations, independent browser, MCP review/forms, PDF, English/Mandarin local speech, hidden simulated mic/collapsed-panel stop, session archive/folder isolation, screenshot privacy, shortcuts/shutdown. Physical mic, Windows/macOS native behavior untested.
-12 visual page/size combinations passed (1440×960,1100×720); screenshots inspected. Source and release previews in `.work/validation/screenshots` / `release/preview`.
-Live Codex account-backed netlist/cutoff workflow passed, and actual Claude2.1.351 stream/image protocol passed against a local SSE fixture (no Claude account). Live Crossref/arXiv requests passed. Evidence is in docs/validation.
-200 sequential local-fixture tasks,400 model calls,200 notes + provenance and bounded600 events passed. Report docs/validation/repeated-session.json. This is a short stress check, not an overnight test.
-English tiny and Mandarin small Whisper CPU/int8 passed. Vocabulary hints implemented end-to-end. Public audio fixtures are hash checked by scripts/prepare-voice-fixtures.py and not shipped. av>=14,<17 pin retained.
-Session history implemented: local archives, same-folder restore without action replay, folder context reset, archive/settings serialization lock. Monitor dispatch now claims the agent before awaiting audit persistence to avoid losing a change to a competing user task.
-Final Linux AppImage174807012 bytes, Debian146992336 bytes, Windows NSIS145558549 bytes and Windows zip184396595 bytes built. Windows cross-build unsigned and never executed on Linux. Linux helper35MB rebuilt; glibc2.39 minimum. macOS native build/sign/notarization not performed. Native input uses primary screen/X11; independent browser pointer does not move OS cursor.
-`release/open-skydive-RA-0.1.0-source.zip` comes from exactly3924d7b,422 entries,4207055 bytes, CRC passed, no node_modules/venv/.work/cache/release payloads. `release/SHA256SUMS`, `release/release-manifest.json` and `release/validation-results.json` are present. Static33 checks passed; Windows ZIP CRC passed695 entries. Manifest package revisions both3924d7b/clean.
-Linux app.asar SHA256 `fa758736a77ddec8a3c05df01e653225d195eeb707552f9708261b5cbdb81a21`. Windows app.asar `0c921ec68dfb64aa9c66cc19577c8b4bb8defc1d9703e6f91f1ce06a02eb4170`.
-npm production audit0 known advisories. NPM208 components/103 original notice texts/0 missing. Native14 component records plus original Python licenses. Faulty notice-code/pyc copies removed. All required original legal notices retained.
-`release/START_HERE.md` gives Chinese handoff, source/build revision, first setup and platform limits. English/CN bundled docs updated. Curated repository CSV516 entries is not exhaustive GitHub coverage. No proprietary Skydive core; optional installed OpenDyv MCP preset unverified with real official-service account. No dedicated commercial EDA adapter/hardware control/OCR/full-duplex streaming/native Wayland input.

## Active overnight check — do not mark completed yet

Real12-hour cadence check **started2026-12-17 21:58:52 SGT**, expected completion around2026-12-18 09:59SGT if the host stays running. It uses the exact final Linux app.asar hash above, sandboxed hidden Xvfb app, a local protocol fixture, actual log monitor -> read_file -> write_file -> verify, every5minutes, renderer reload every12 observations. No cloud inference or physical device control. First observation verified in10s.

-Host process PID162704; managed exec session3454. Sleep inhibitor PID162689, scope sleep only, released when the harness exits. No persistent power-setting change.
-Report `.work/validation/soak.json`; log `.work/validation/soak.log`; intended max144 observations over12h (last iteration timing can vary). Actual samples, elapsedMs, status and errors are authoritative. The configured duration is not evidence of completion.
-Workspace `.work/soak-*` is isolated. `.work/STOP_SOAK` explicitly stops the harness. Do not create it unless stopping is intended. Do not launch a duplicate test or mutate `release/linux-unpacked` while this run is active.
-Two short monitor smokes passed:72s/3 observations, then61.2s/2 observations with renderer reload on every observation. Revised low-overhead state-event sampler was validated in the second smoke.

## Tomorrow remaining work

1. Read actual soak report/log and verify its PID/process if still running. If passed, copy report to release/soak-result.json (and optionally docs/validation), attach status/actual duration/samples to release/validation-results.json. If failed, investigate concrete error and rerun only affected checks/builds. Do not infer12h completion from configuration or a stale snapshot.
2. Reverify release hashes against SHA256SUMS. Package/source revision must remain3924d7b unless application code was intentionally changed and all relevant packages regenerated. The current source archive is exact, already CRC checked. Do not regenerate the manifest blindly from a later docs-only HEAD and mislabel the build source.
3. Check docs/README and handoff for factual limits, not feature promises. Final deliver in Chinese with clickable absolute project/install/source/reference links, one interface preview, short startup instructions and exact Linux/Windows/macOS evidence. User asked for delivery tomorrow, not a premature completed claim tonight.
4. Stop/disable the one-shot follow-up after delivery; mark persistent goal complete only when the requested work and delivery are actually done. No remote GitHub publication is authorized or performed. Never stage .work/release/models/runtimes/venv/node_modules. No subagents authorized/spawned.

## Tomorrow delivery

One-shot heartbeat `open-skydive-ra` is ACTIVE for 2026-12-18 18:00 Asia/Singapore (`FREQ=DAILY;BYHOUR=18;BYMINUTE=0;BYSECOND=0;COUNT=1`), current chat. Prompt reads this checkpoint and finishes real validation/packages/checksums before delivery, then disables that follow-up. User was told computer/Codex must remain running. Keep the persistent goal active until the intended work is actually complete; do not mark it complete merely for a checkpoint.
