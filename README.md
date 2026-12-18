<div align="center">
<img src="public/brand/icon.png" width="88" alt="open-skydive-RA icon"/>
<h1>open-skydive-RA</h1>
<p>Your private research assistant. From a first question to a reproducible result.</p>
<p>Engineering · circuits · computing · literature · experiments · scientific communication</p>
</div>

**Development preview, 0.1.0.** A private research-assistant desktop app focused on circuits, computing and reproducible engineering work. Linux x64 has been tested; Windows x64 installers are cross-built and await native testing. macOS source and build configuration are provided, without a native release yet. This is an independent project with original application code and branding; it does not include proprietary Skydive source.

![open-skydive-RA workspace](docs/media/workspace.png)

## Release and validation

[Download 0.1.0 preview](https://github.com/Mojumi8/open-skydive-RA/releases/tag/v0.1.0) · [Source and issues](https://github.com/Mojumi8/open-skydive-RA)

The first release includes Linux x64 Debian/AppImage packages, Windows x64 installer/portable packages, matching source and SHA-256 checksums. On Ubuntu 24.04 or a compatible system, prefer the Debian package; the bundled Linux helper requires glibc 2.39 and native input uses X11. Read the [delivery guide](docs/DELIVERY.md) and [platform limits](docs/PLATFORMS.md) before setup.

The frozen application build passed **67 unit/integration checks**, **21 packaged Linux desktop scenarios**, and a **12-hour isolated fixture soak with 144 monitor tasks and 12 renderer reloads**. This exercises actual file tools against a local model-protocol fixture, not continuous remote inference or physical equipment. See the [validation record](docs/VALIDATION.md) and [soak audit](docs/validation/soak-audit.json). Physical microphone/speaker, native Windows/macOS behavior and real official-service sessions still need separate checks.

## What it does

- **Choose your model.** OpenAI-compatible cloud/local endpoints, Anthropic Messages, Ollama, and installed Codex/Claude CLI. Presets cover DeepSeek, Qwen/DashScope, Kimi, GLM, SiliconFlow, Doubao/Volcengine and MiniMax. Base URLs and model IDs are editable; discovery uses the provider’s model list. Account/model availability is not assumed.
- **Speak a research instruction.** Opt-in microphone, voice activity detection, configurable speech API or local Whisper, optional wake phrase and terminology hints, editable transcript or automatic submission, optional system speech output. This release transcribes after a pause; it does not claim full-duplex speech-model inference.
- **Work in an independent browser.** Built-in sandboxed Chromium, DOM text and element positions, images, its own cursor/input dispatch. Your OS mouse stays where you left it. No extra browser download is needed for the app.
- **Observe and assist on the desktop.** Explicit primary-screen sharing, annotated regions and cursor marker, native clicks/typing/shortcuts/scrolling, local action review and emergency stop. Native input shares the OS pointer. Desktop coordinate actions require a fresh observation; disabling sharing clears the cached desktop image. Linux input uses X11/XTEST; native Wayland input is not included.
- **Keep research evidence.** Live Crossref/arXiv metadata, saved papers, BibTeX export, accessible PDF retrieval and bounded PDF text extraction with page numbers. Scanned PDFs need external OCR. No fabricated citation database is bundled.
- **Run reproducible engineering steps.** ngspice, KiCad DRC/ERC/netlist export, Jupyter execution, pytest and Icarus Verilog compile recipes. External software must be installed. Inputs are inspected, execution is reviewed, and stdout/stderr/exit status/provenance are retained separately.
- **Make figures and conceptual images.** CSV-to-SVG with units and provenance, linear/log axes; optional OpenAI-compatible image APIs. Generated conceptual art is labeled separately from data-derived figures.
- **Monitor experiments.** Workspace log/text changes or significant primary-screen changes can wake an idle assistant. Busy-task changes are retained for later inspection. Monitors run while the app is open; Stop clears them.
- **Connect tools both ways.** Expose the assistant through MCP to coding agents, or connect installed MCP servers from Settings. An experimental official-service bridge preset uses a separately installed client’s `mcp` command. Nested confirmation forms are answered locally by you. Live official-service access has not been verified here.
- **Keep your research sessions.** New sessions and research-folder changes archive the current conversation locally. Session history can restore a matching-folder discussion without replaying actions. Folder changes start fresh context.
- **Keep control.** Versioned workspace files, isolated renderer IPC, no generic model shell tool, bounded action/step schemas, configurable review modes, OS-encrypted API keys when a secure keyring exists. Without one, configured keys remain in memory for the app session.

English is the default interface. Chinese, Japanese, German, Spanish and French navigation, primary actions and research workflows are available; some technical configuration text remains English in this preview.

Publishing CI passed Linux and macOS source checks/builds. **Windows CI still fails one MCP stdio connection check**; it is recorded in the [publication and CI report](docs/PUBLISHING.md). Hosted builds do not establish physical audio or OS permission behavior.

## Start from source

Use **Node.js 24 LTS** and npm 10+ (npm 11 recommended). Python 3.12 is recommended for optional native/local-speech development; the packaged Linux helper does not require a Python installation.

```bash
npm ci
node node_modules/electron/install.js  # only if your npm policy skipped install scripts
npm run native:setup
npm run dev
```

For a production launch:

```bash
npm run build
npm start
```

The development server binds to `127.0.0.1` only. On Linux use an X11 desktop for native input. OS screen-recording, microphone and accessibility permissions must be granted where required. See [platform setup](docs/PLATFORMS.md) for native packages and platform-specific paths.

## First research session

1. Open a research folder with **Open workspace**. You can copy the [examples](examples/) into it to try a circuit or notebook workflow.
2. In **Settings → Model connections**, add your API/local endpoint or installed CLI, choose a model, and test the connection. For Ollama/local servers, **Discover models** lists models already served; the app does not silently download LLM weights.
3. For voice, open **Settings → Voice**. Choose a speech API, or install the optional local speech runtime. The first Whisper use downloads the chosen speech model; a local CTranslate2 model folder can also be used offline. Add circuit/software terminology under Vocabulary hints when needed. Toggle the microphone to start listening. With automatic submission off, the transcript appears in the composer for editing.
4. Choose a workflow or type a concrete instruction. Inspect proposed actions in the assistant panel. Use **Settings → Workspace & control** to select workspace automation or session-only desktop assistance when you want fewer routine prompts.
5. Inspect outputs in **Artifacts**, save citations in **Literature**, and use Session history or export the session record when useful. The microphone remains active while the app is hidden until you stop it; its status stays visible when the assistant panel is collapsed.

**Emergency stop:** `Ctrl/⌘ + Alt + Shift + S`. **Microphone toggle:** `Ctrl/⌘ + Shift + Space`. Stop cancels active work and clears monitors; session-only desktop assistance is reset.

## Model and CLI setup

The app uses your own provider and account. API keys belong in the Settings password field, not in a prompt or source file. Some provider regions and billing products use different endpoints; update the base URL accordingly.

- Local inference: serve an OpenAI-compatible endpoint from Ollama, LM Studio, vLLM or your own server. Enable vision only for a model that supports images.
- Codex CLI: install and sign in normally, then select its executable. The adapter uses a temporary directory, `exec`, read-only sandbox, no project configuration, and structured action proposals. It does not use permission-bypass flags.
- Claude CLI: install and sign in normally. Use a current release with `--safe-mode` support. The proposal adapter disables customizations, built-in tools and external MCP configuration for that invocation; screenshots use structured stream input. The desktop app executes reviewed proposals.
- On Windows, standard CLI `.exe` or known npm JavaScript entry points are resolved without running a shell command string. For custom wrappers choose a native executable.

## External tools and official-service bridge

**Settings → Tool servers** accepts an installed stdio MCP executable and a JSON array of arguments. Connect to discover its real tools and input schemas. The assistant can use them, or you can try one directly without a separate chat model. Save Settings to retain the server definition; connections are established explicitly for the current app session.

The **official-service bridge** preset runs the installed client listed in [references](docs/REFERENCES.md) with `mcp`. Install and sign in to that client using its own workflow first. This app does not extract its account token or claim an official Skydive API. A delegated engine retains its own permissions, screen/microphone handling, action policy and account requirements. Generic MCP interaction and nested confirmation forms have a test fixture; a real official-service session remains unverified.

Linux also has an optional private-desktop client preset. It configures the installed client's separate display; its applications still have normal user file access, and its dependencies/account remain external. See the [bridge setup and boundaries](docs/OFFICIAL_SERVICE_BRIDGE.md).

To expose this app’s tools to Codex or Claude, open **Settings → Workspace & control → Show MCP configuration**. Merge the generated server entry into your existing client configuration. Keep the desktop app open. The stdio server connects through an authenticated local pipe/socket, not a public network listener. An external agent cannot approve itself through the MCP interface.

## Build and verify

```bash
npm run check
npm test
npm run build
npm run test:e2e
npm run native:build
npm run package:linux
npm run package:win
npm run package:mac
# Optional account-backed CLI smoke test: scripts/validate-live-cli.mjs
```

Use the native OS to build its Python helper and release. A CI matrix is provided for Linux, Windows and macOS. Linux X11 input tests must run in an isolated Xvfb desktop, not against a researcher’s live applications:

```bash
xvfb-run -a -s '-screen 0 3200x2000x24' env RA_NATIVE_TEST=1 RA_REQUIRE_SANDBOX=1 XDG_SESSION_TYPE=x11 npm run test:e2e
```

Optional real engineering checks use `RA_RUN_ENGINEERING=1` with the external software installed. Prepare public audio fixtures with `native/.venv/bin/python scripts/prepare-voice-fixtures.py`, then enable `RA_VOICE_TEST=1`, `RA_MANDARIN_TEST=1` and/or `RA_MICROPHONE_TEST=1`. See [validation](docs/VALIDATION.md) for exact prerequisites and commands. Model/API tests use mock endpoints unless the validation record explicitly states otherwise.

## Documentation

- [Engineering workflows and research scope](docs/research/ENGINEERING_WORKFLOWS.md)
- [Engineering software integration map](docs/research/ENGINEERING_SOFTWARE.md)
- [Architecture](docs/architecture/ARCHITECTURE.md)
- [First session / 中文快速开始](docs/GETTING_STARTED.md)
- [Platform setup and limits](docs/PLATFORMS.md)
- [Validation record](docs/VALIDATION.md)
- [Requirements and evidence](docs/REQUIREMENTS_AUDIT.md)
- [Reference projects and researched repository catalog](docs/REFERENCES.md)
- [Original asset prompts](docs/ASSET_PROMPTS.md)
- [Development checkpoint](docs/PROJECT_STATUS.md)

The application source is MIT-licensed. Third-party components retain their licenses and notices. Research outputs need scientific review; hypotheses, conceptual art and simulated/analytic examples are labeled according to their source.
