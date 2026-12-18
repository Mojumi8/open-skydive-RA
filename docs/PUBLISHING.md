# Public repository and release record

Published on 2026-12-18 with the user's explicit choice of the Mojumi8 account.

- Repository: https://github.com/Mojumi8/open-skydive-RA — public, default branch main, MIT source license.
- Preview: https://github.com/Mojumi8/open-skydive-RA/releases/tag/v0.1.0 — public prerelease, 11 uploaded assets.
- The release tag points to the frozen application build `ac9f20fca7a44d8816437d239bfe203a06e30005`. The source ZIP and Linux/Windows installers remain byte-for-byte the previously validated build. Newer main-branch changes are separate from those binaries.
- GitHub's SHA-256 digest and size matched the local staged file for all 11 assets. [Publication verification](validation/github-publication.json). The downloaded Windows installer uses `open-skydive-RA-Setup-0.1.0.exe`; only the filename was normalized from spaces to hyphens. The attached checksum list and manifest use the actual download names.
- README now includes an actual desktop screenshot, setup links, implementation boundaries and release downloads. Development environments, local credentials, model weights and unpacked build directories are excluded from Git.

## Hosted checks after publication

[Workflow run 50229319637](https://github.com/Mojumi8/open-skydive-RA/actions/runs/50229319637) tested source commit `e963f4d748d595328aea8a7289d6bc35d90f7bfb`.

| Runner | Result | What it establishes |
|---|---|---|
| ubuntu-24.04 | Passed | Typecheck, unit suite with optional engineering checks skipped, desktop E2E including isolated X11 input, native-helper build and Linux packaging. |
| macos-15 | Passed | Typecheck, unit suite, source desktop scenarios, native-helper build and unsigned ZIP packaging on the hosted runner. This does not validate physical audio, macOS TCC/accessibility permissions, signing or notarization. The workflow artifact is separate from the frozen release. |
| windows-2022 | **Failed: one MCP stdio test** | Typecheck, unit suite and app build passed. Source desktop E2E had 11 passed, 9 skipped and one failure: the app's MCP stdio subprocess closed its connection. Native-helper/package steps did not run in that job. The cause has not been established; this is not claimed as a passing Windows validation. |

## Follow-up boundaries

The first publication exposed an unsupported macos-14 runner label, a Unix-only path assertion and a macOS temporary-directory socket address exceeding the platform limit. Main now uses macos-15, portable test paths and a short `/tmp` fallback for long Unix socket addresses. Local typecheck, focused unit tests and 17 source desktop checks passed after the socket correction; optional speech checks were skipped for that supplementary run. The original packaged 12-hour result still applies only to its recorded app.asar hash.

The Windows MCP failure remains recorded rather than skipped or hidden. The PDF test's secondary missing-model error came from Playwright replacing a failed worker without the earlier fixture settings; each new worker now initializes its own local model fixture, and PDF extraction subsequently passed on Windows CI. Clearing Electron's Node-mode environment removed the earlier startup TypeError, but did not resolve the remaining MCP connection closure.

For macOS source builds use current main, which contains the socket-length fix; the frozen release source ZIP predates it. For Windows the available installer remains the unsigned Linux cross-build described in the original validation record. No physical end-user installation has been validated on Windows or macOS. Downloaded release binaries and newer CI artifacts should not be presented as the same build.
