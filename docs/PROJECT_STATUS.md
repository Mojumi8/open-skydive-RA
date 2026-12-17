# Active development checkpoint

Updated 2026-12-17 22:29 Asia/Singapore. User authorized up to 24h and requested delivery tomorrow, with engineering/circuits/computing emphasis. This remains an active development preview.

## Environment

Project: `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`. New Git repository on main. No applicable AGENTS.md; no agents spawned. Prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin` to PATH for Node24 (system default Node18/npm9 is too old). `npx npm@11 install` was needed initially. Python3.12 dev venv is `native/.venv` (created using --copies on NTFS). Never stage .work, runtimes, venv, node_modules or release artifacts.

## Implemented

Original Electron45/React19/TypeScript application and generated branding. Six pages: Workspace, Literature, Research lab, Artifacts, Monitors, Settings. English default, Chinese/Japanese/German/Spanish/French common navigation, primary actions and workflow translations; technical configuration partly English.

Provider/API/local/CLI adapters, model discovery, bounded one-action loop, review/workspace/session modes, versioned workspace and provenance, sandboxed independent browser, primary desktop observation/native input/annotations, Crossref/arXiv with year filters, stable BibTeX keys, PDF retrieval/text reading, CSV linear/log plots, image API, seven engineering recipes, log/screen monitors, VAD/API/local Whisper speech and cancellation, authenticated MCP server/client with local nested forms and installed OpenDyv bridge preset. See README and architecture for exact scope. No proprietary Skydive engine or account token extraction.

## Previous packaged checkpoint (2026-12-17 21:59 SGT)

**Superseded source: post-checkpoint hardening is now ready for a fresh release build. The artifacts below are still the old3924d7b snapshot until replaced.**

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

## Post-checkpoint hardening

-Added Windows Python launcher3.11/3.13 fallbacks, native microphone-loss/recorder-error cleanup and rejection of late browser-recognition results after stop/end/error. Added action intent before execution, retained even if cancellation prevents a success result. Monitor UI now describes actual review modes accurately.
-Added optional Linux private-desktop external-client preset (`opendyv mcp --ghost --ghost-size 1280x720`), persisted without starting the engine. Docs/OFFICIAL_SERVICE_BRIDGE.md records upstream flags/trust boundary, normal file access and unverified service/ghost account behavior. Nine reference repos rechecked through GitHub connector; DeskDive dual license verified in Cargo.toml despite GitHub detected-license metadata choosing Apache.516 catalog entries include191 unclassified and152 without a recorded license; not516 vetted open-source alternatives.
-Fixed bounded-log UI effect: key by last event ID, not array length, so automatic scroll/speech dispatch continues after600 events. Actual200-task stress passed with115 speech-reply dispatch checks at the event limit and final scroll-position assertion; speech output is mocked (no speaker claim). Report docs/validation/repeated-session.json.
-67 unit/integration checks across17 files passed, all real engineering flags enabled.21 sandboxed source E2E passed (includes mic disconnect and Linux preset persistence). Subsequent last-event UI fix separately passed200-task stress. Need final packaged21 E2E after refreshing artifacts.
-Visual walkthrough expanded to16 combinations, including Voice and Tool servers at two sizes. Confirm latest /tmp/open-skydive-ra-visual-candidate.log and inspect small-window Tools screenshot. Quiet speech stress harness smoke verifies init-script mocking across reload; /tmp/open-skydive-ra-session-quiet.log.
-REQUIREMENTS_AUDIT.md maps full request to implementation/evidence/limits. Native/assets/dependencies unchanged. Further boundary fixes: browser visible controls filtered before cap; valid/canonical workspace folders checked before saving; settings broadcast to UI; ENOTDIR bootstrap recovery; concurrent text/binary versioning; repeated PDF/image paths retain provenance.67 unit/integration checks across17 files passed; a fresh full21 E2E run passed46.5s. No agents spawned.

## Intentionally stopped baseline

Old exact3924d7b cadence run started21:58:52SGT and was intentionally stopped after951054ms (~15.85min), four actual observations, because the app source changed. It is NOT a12h pass. Reports preserved as `.work/validation/soak-baseline-3924d7b-stopped.json` and `.log`. Managed exec session3454 is terminal; old sleep inhibitor released. `.work/STOP_SOAK` was removed after terminal status confirmed. Do not resume or duplicate that stopped instance.

## Next release / overnight actions

1. Fresh full21 E2E after final boundary fixes passed46.5s; targeted two-browser/history cases and full67 unit checks passed. Commit the clean updated source and record its revision. Refresh BOTH Linux and Windows artifacts from that commit, plus matching source ZIP; do not accidentally archive the old391 source. Native helper is unchanged and need not be rebuilt.
2. Run actual Linux packaged21 E2E (sandbox/DPI2/native/local speech/all mic flags), static package checks, ZIP CRCs, source CRC and SHA sums. Update release/validation-results.json and handoff to new revision/counts64/21. Do not copy stale manifests/preview counts.
3. Start a new12h cadence run against the new exact Linux executable, after confirming no active prior soak. Use systemd-inhibit sleep scope and Xvfb,5min interval, hourly renderer reload. Record session/PID/hash/start/end estimate here. It must actually finish before claiming12h passed. Its report/log are .work/validation/soak.json/.log. No cloud account/physical control.
4. Final delivery tomorrow: copy actual soak result into release, attach actual status/duration/samples; verify hashes and exact source match. If it fails, investigate concrete error and rerun only affected checks. Native Windows/macOS behavior remains unverified. User planned later checks on other machines; do not claim remote CI executed.
5. Deliver in Chinese with absolute links to project, builds, source, references and a preview. Stop follow-up after delivery and mark goal complete only when all required work/delivery finished. No GitHub publication authorized. Never stage .work/release/models/runtimes/venv/node_modules.

## Tomorrow delivery

One-shot heartbeat `open-skydive-ra` is ACTIVE for 2026-12-18 18:00 Asia/Singapore (`FREQ=DAILY;BYHOUR=18;BYMINUTE=0;BYSECOND=0;COUNT=1`), current chat. Prompt reads this checkpoint and finishes real validation/packages/checksums before delivery, then disables that follow-up. User was told computer/Codex must remain running. Keep the persistent goal active until the intended work is actually complete; do not mark it complete merely for a checkpoint.
