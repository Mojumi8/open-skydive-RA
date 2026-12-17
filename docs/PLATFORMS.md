# Platforms, installation and compatibility limits

Development date: 2026-12-17. Cross-platform source and a build artifact do not establish native behavior on another operating system. See [validation](VALIDATION.md) for the exact checks performed.

| Capability | Linux | Windows | macOS |
|---|---|---|---|
| Desktop app / research APIs / workspace | Implemented, development machine tested | Shared app code, native-host check required | Shared app code, native-host check required |
| Independent research browser / own pointer | Built-in sandboxed Chromium; tested | Same implementation; native-host check required | Same implementation; native-host check required |
| Screen observation | Primary monitor via Electron; X11 tested | Primary monitor; permissions/DPI check required | Screen Recording permission; native check required |
| Native input | X11/XTEST; tested at DPI1 and DPI2; exact RandR primary offset | Native input helper or assembled embedded Python runtime; runtime check required | Accessibility permission and helper; runtime check required |
| Native Wayland input | Not implemented; use independent browser | N/A | N/A |
| Annotations | Transparent click-through window; X11 tested | Implementation prepared | Implementation prepared; macOS permissions/window behavior need checking |
| Microphone / phrase ASR | API/local pipeline; English/Mandarin IPC and simulated microphone tested | Same pipeline; microphone device check required | Microphone permission; native device check required |
| Local Whisper | Optional private Python runtime, model cached | Optional full Python3.11–3.13 runtime | Optional full Python3.11–3.13 runtime |
| Codex/Claude CLI proposals | Actual Codex account workflow; vendor Claude protocol against local fixture | Executable/known npm shim resolver implemented | Same CLI contract; GUI PATH may need an absolute executable |
| Engineering software recipes | Actual ngspice, KiCad DRC/ERC/export, Jupyter, pytest and Icarus checks | Requires installed programs and native-host check | Requires installed programs and native-host check |

## Linux

The supplied x64 helper is built on Ubuntu24.04 with glibc2.39; use Ubuntu24.04 or a compatible/newer distribution. Older distributions require rebuilding the helper on their supported baseline. Use X11, `libX11` and `libXtst` for native input. The helper uses system X11/XTEST libraries directly; Tk, scrot and a Python Xlib package are not required for this input path. `xrandr` improves exact primary-monitor offset/scaling mapping; a display-scale fallback is available. Native input on Wayland is intentionally not simulated through X11 compatibility layers.

The app itself includes Chromium and does not need a separate Playwright browser installation. Playwright is a test dependency only. The release helper is bundled; source development uses `npm run native:setup` and `npm run native:build`.

AppImage execution may require FUSE. On hosts without it, extract using the AppImage’s supported extract/run option. Chromium sandbox support also depends on host policy and installation; do not silently disable it as a general installer behavior. The final Linux Xvfb checks explicitly enable the Chromium sandbox and assert that `--no-sandbox` is absent. This establishes the development host’s behavior, not every distribution policy. A distribution-native package is preferable for managed installations.

## Windows x64

Build on Windows using Node24, Python3.12, and the native build scripts, or use the cross-built x64 NSIS installer/portable zip when supplied. Both artifact types were produced on Linux; neither has been run on a Windows host. A Windows runtime check is still required for screen coordinates, mixed DPI, microphone selection, hotkeys and focus restoration.

The cross-build helper runtime is assembled with `scripts/build-windows-runtime.py`. It downloads the official CPython3.14.11 Windows x64 embeddable distribution, checks its published SHA-256, and assembles pinned pure-Python input/document libraries plus the matching Pillow Windows wheel. The provenance manifest and original licenses are retained. The Windows executable is never executed on the Linux build host.

A native `ra-native.exe` is preferred when built on Windows. Otherwise, the app can use the embedded runtime for desktop input/PDF reading. This runtime deliberately does not provide pip, venv or Whisper. For local speech, use the optional full Python3.11–3.13 runtime installation from Settings, or configure a speech API.

CLI executables with spaces are passed as executable paths, not interpolated into a shell string. Known npm Codex shims can be mapped to their JS entrypoint; current Claude native `bin/claude.exe` and documented npm wrapper layouts are recognized. Other tool-server `.cmd` shims are not interpreted; use `node.exe` and the installed JS script path instead.

The Linux-to-Windows packaging wrapper uses electron-builder26.18.1’s NSIS `UninstallerReader` to extract the generated uninstaller without executing its Windows stub. A narrow version/filename/PE check limits that build-time fallback; Windows-native builds use the standard builder path. See `scripts/nsis-linux.cjs`. This is packaging evidence, not installer execution evidence.

## macOS

Native builds should run on macOS. The configuration includes microphone usage text, screen-capture usage text and hardened-runtime entitlements. A release for public distribution requires a developer signing/notarization workflow; no signing identity has been used here.

Allow the app’s Screen Recording and Accessibility permissions for desktop assistance, and Microphone for voice. If the helper is a separate process, verify the effective permission attribution on the target macOS version. A TypeScript build or Linux test cannot validate TCC behavior.

The standard KiCad CLI location is detected at `/Applications/KiCad/KiCad.app/Contents/MacOS/kicad-cli`. Homebrew ngspice/iverilog paths are recognized. For an installed coding agent not found in a GUI app’s PATH, select the absolute executable path in Settings.

## External program overrides

Programs are executed as a command plus an argument array, never a model-generated shell command. For a custom installation, environment overrides include:

- `RA_NGSPICE`, `RA_KICAD_CLI`, `RA_IVERILOG`
- `RA_JUPYTER` and `RA_RESEARCH_PYTHON`
- `RA_PYTHON` for the optional helper/speech Python executable
- `RA_USER_DATA` for isolated development/test state

The app does not install commercial engineering software, acquire model accounts, or alter a coding agent’s existing configuration automatically.
