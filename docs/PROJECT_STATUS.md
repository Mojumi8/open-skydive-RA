# Active development checkpoint

Updated 2026-12-18 00:16 Asia/Singapore. User requested careful development within24h and delivery on2026-12-18. Engineering focus: circuits and computing, with broader engineering guidance. Goal remains active until real validation and delivery complete.

## Environment and source

Project `/media/liu/936FF2B101332F9E/tools/open-skydive-RA`. Prefix `/home/liu/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/bin` for Node24. System Node18/npm9 is too old; use npm10+ (npm11 recommended). Python3.12 voice development venv: native/.venv (--copies on NTFS). No AGENTS.md, no agents spawned/authorized. Never stage .work/release/models/venvs/runtimes/node_modules.

**Frozen application/source build:** `ac9f20fca7a44d8816437d239bfe203a06e30005`. Both packages record that clean revision. Later operational docs commits may be newer; app source and source ZIP must remain tied to this frozen revision unless intentionally rebuilt. Do not regenerate the manifest blindly from a later docs-only HEAD. The source ZIP is exact git archive of the build commit.

## Implemented and verified

Original Electron45/React19/TypeScript application, six pages, AI-generated branding. English default; Chinese/Japanese/German/Spanish/French common navigation/actions/workflows, some technical text English. See REQUIREMENTS_AUDIT.md for full mapping.

Model/local/Chinese APIs, Ollama-compatible endpoints, Codex/Claude CLI; bounded one-action loop and review/workspace/session modes; independent research-browser cursor; primary desktop input/annotations; literature/BibTeX/PDF; seven engineering recipes; actual SPICE table->CSV, plots/images/provenance; file/screen monitors; VAD/API/local Whisper and vocabulary; archived sessions/folder context; authenticated MCP client/server, installed service/private-desktop presets. No proprietary Skydive core or account-token extraction.

- **67 unit/integration checks across17 files passed** with all real engineering flags, including ngspice42, KiCad9.0.9 DRC/ERC/SPICE export, Jupyter, pytest and Icarus12.0. Log release/unit-integration.log.
- **21 E2E scenarios passed against the final packaged Linux app in46.0s**, Chromium sandbox enabled/no no-sandbox, Xvfb3200×2000/DPI2, forced Python ASCII environment. Log release/packaged-e2e.log. Includes Unicode native input/clipboard, annotations, independent browser beyond150 hidden controls, MCP gates/forms, PDF, English/Mandarin local speech, hidden/collapsed microphone stop, disconnect handling, session/folder isolation, invalid-folder rejection, sharing/cache privacy, private-desktop preset persistence without launching engine, shortcuts/shutdown.
-200-task stress passed400 fixture model calls,200 outputs+provenance, reload and600-event bounds.115 mocked UI speech dispatches at the event limit, final scroll check passed. No speaker-hardware claim. docs/validation/repeated-session.json. Quiet mock-init across reload also smoke-tested.
-16 visual page/size combinations passed, including Voice and Tool servers at1440×960 and1100×720; compact screenshots inspected. release/preview includes actual final packaged workspace screenshot.
-Live Codex account-backed RC workflow passed; actual Claude2.1.351 image/stream protocol passed against a local fixture, without Claude account. Live Crossref/arXiv passed. Other providers use protocol fixtures, not real Chinese/cloud accounts. Physical mic/speaker/instruments and live official-service sessions unverified.
-Root/canonical settings broadcasts, invalid-directory recovery, concurrent/versioned binary PDF/images, action intent on cancellation, mic lifecycle/late-event cleanup, Windows Python launcher3.11/3.13 fallback and long-session UI were hardened. All corresponding checks passed.
-npm production audit0 known advisories; NPM208 components/103 original notices/0 missing; native14 records and original Python licenses retained. No new deps since audit. Required notices are preserved, not app branding.
-33 static package checks passed; Windows ZIP CRC698 entries, source ZIP CRC428 entries, no dev/venv/cache payload. Linux helper unchanged35MB, glibc2.39 minimum; Windows embedded CPython3.14.11 SHA-verified, never executed on Linux. Windows unsigned cross-build; macOS source/entitlements/CI only. Remote CI not run.

## Frozen artifacts

- `open-skydive-RA Setup 0.1.0.exe` — 145567357 bytes; SHA in release/SHA256SUMS.
- `open-skydive-RA-0.1.0-source.zip` — 4221365 bytes; SHA in release/SHA256SUMS.
- `open-skydive-RA-0.1.0-win.zip` — 184405808 bytes; SHA in release/SHA256SUMS.
- `open-skydive-RA-0.1.0.AppImage` — 174815339 bytes; SHA in release/SHA256SUMS.
- `open-skydive-ra_0.1.0_amd64.deb` — 146998796 bytes; SHA in release/SHA256SUMS.

Linux app.asar SHA `bc40c1cb706c23b2ce2b823a1001dedc8a0baf53e541be7392c47b7a0345e9ac`.
Windows app.asar SHA `c1b79571bebb3fb58e55df6937d4eb4a7600f88010777cd6678fccb549464d04`.

release/START_HERE.md, release/release-manifest.json, release/validation-results.json and SHA256SUMS are present. README, primary-source engineering software map, REFERENCES (516 curated records,191 unclassified,152 no recorded license), bridge guide and requirements audit are complete. Nine key repos rechecked; DeskDive dual license verified in Cargo.toml. Do not call the516 records vetted open-source alternatives.

## Active supervised exact-build soak — confirmed live

The original managed exec76670 exited143 after19 verified observations (last sample5405107ms). PID183271 and its children were confirmed gone; no app-written failure was recorded, so the SIGTERM source is unconfirmed. It is NOT a12h pass. Evidence preserved in .work/validation/soak-ac9f20f-managed-interrupted.json/.log. Watcher cellg2:390 is terminal.

A standalone systemd user-service launch failed before the test; direct probe exited133 with Chromium SUID sandbox-helper configuration error. Current tool process runs under `chatgpt (unconfined)` AppArmor profile; unprofiled services have a different namespace policy. Global AppArmor/sandbox settings were NOT changed. A detached user scope inherits the already-tested development-session profile while moving the job out of managed foreground execution. Its61.2s/two-observation/two-renderer-reload smoke passed. This is an execution-context adjustment, not an app-code change.

**New final run started 2026-12-17T16:13:49.298Z UTC =2026-12-18 00:13:49SGT**, expected completion about12:14SGT. Actual Node PID **215014**; launcher214999. Specific unit **open-skydive-ra-soak-final-ac9f20f.scope**, active/running, actual process confirmed live, first observation passed10s. Unit launch metadata .work/validation/soak-launch.json. No managed exec session owns this detached job. Do not wait on old session76670 or create another test while the scope/PID is live.

-Harness unchanged from frozenac9f20f, app.asar hash stillbc40c1cb706c23b2ce2b823a1001dedc8a0baf53e541be7392c47b7a0345e9ac.12h intended,5min cadence, reload every12 observations; systemd scope maximum13h. Sleep-only inhibitor releases with the process. No startup persistence or global power setting change.
-Report .work/validation/soak.json and .log. Check `systemctl --user show open-skydive-ra-soak-final-ac9f20f.scope -p ActiveState -p SubState -p TasksCurrent -p ControlGroup` plus the actual report PID/command. A report saying running alone is insufficient; verify live process/unit. A transient observation error is not termination. Stop only deliberately via .work/STOP_SOAK or systemctl --user stop of this exact scope.
-Linux package/native E2E remains valid **within the development session's existing AppArmor context**. Uninstalled unpacked ordinary-service launch was not portable to that context. Debian package postinst and resources/apparmor-profile statically verified: installs application-scoped userns profile for /opt/open-skydive-RA/open-skydive-RA, standard SUID fallback only where user namespaces unavailable. Actual .deb installation has NOT been performed. Handoff recommends normal .deb installation; never advise global AppArmor disable/arbitrary setuid copies.
-The old3924d7b intentional15.85min/four-observation stopped baseline also remains retained as documented; neither interrupted run counts as overnight success.

## Remaining / delivery

1. Wait by polling the exact live scope and Node PID above; old session76670 is terminal. Never restart because an observation times out. If passed, copy actual report to release/soak-result.json and attach duration/samples/status to validation-results.json. If failed, investigate the actual error and perform only affected repair/check/build steps. Do not infer12h from config.
2. Verify `sha256sum -c SHA256SUMS` in release after completion, and verify actual elapsed time,144 observations/cadence and12 renderer reloads; preserve the original frozen source revision matching package metadata. Any later docs-only commit is not the build revision. Keep final source/archive/package consistency explicit.
3. Deliver on2026-12-18 in Chinese with absolute project/build/source/reference links, actual final screenshot, brief startup and honest Linux/Windows/macOS evidence. Windows native behavior, macOS TCC/build/signing, physical microphone/speaker, external service/private desktop and commercial engineering adapters remain unverified. Native desktop shares OS cursor; built-in browser is independent. No native Wayland input/OCR/direct instruments/full-duplex model streaming.
4. After actual final delivery, disable one-shot follow-up and mark persistent goal complete. Do not mark complete for a checkpoint or waiting. Do not publish to GitHub; none authorized/performed.

## Scheduled review

Heartbeat `open-skydive-ra` ACTIVE, current chat01a282c6-2cbb-7653-bd9d-7d9b92d6b68a,2026-12-18 18:00SGT one-shot. It reads this checkpoint/soak and delivers if not already done. If the goal completes earlier on2026-12-18 after actual soak, disable it to avoid duplicate delivery. Keep host and Codex running; sleep inhibition only covers the test process.
