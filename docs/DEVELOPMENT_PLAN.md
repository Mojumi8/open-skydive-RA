# open-skydive-RA development plan

User scope: private research assistant, English first with selectable languages, Windows/Linux/macOS, voice instructions, local/cloud/Chinese APIs, local inference, Codex/Claude CLI, independent pointer and annotations. Engineering focus: circuits and computer science, extensible to other experimental engineering software.

## Delivery gates
1. Research and design: audit candidate architecture/licenses and official interfaces; separate reference-only projects from copied code. Document platform limits and official-service boundaries.
2. Foundation: Electron/React/TypeScript, strict IPC schemas, local project storage and credentials, model provider adapters, original branding.
3. Working loop: observation -> model decision -> bounded tools -> verification; review desktop mutations, stop/cancel, isolated browser, research workspace files and provenance.
4. Research tools: Crossref/arXiv literature, BibTeX, CSV plots, notebooks and engineering recipes, experiment file/screen monitoring, reproducible artifacts.
5. Voice: continuous opt-in microphone with VAD and local/API transcription, speech feedback and interruption.
6. Verification: unit/integration tests against mock endpoints, real Linux desktop and isolated-browser smoke tests, production UI walkthrough, packaged Linux app; Windows/macOS CI with explicit untested areas.
7. Release review: clean application branding, legally required third-party notices preserved, references list, setup and troubleshooting, build artifacts and honest capability matrix.

## Decisions
- Build original application code; reuse maintained libraries. Skydive is a product behavior reference, not an available proprietary core to copy.
- Use Electron for cross-platform screen capture/overlay, a built-in sandboxed Electron browser for a separate browser pointer (Playwright is test-only), optional Python helper for native desktop input/local speech. Desktop input itself shares the OS pointer and is labeled accordingly.
- Prefer structured research APIs and software CLIs to coordinate guessing. No invented literature citations or silent parameter changes. Workspace is chosen explicitly and exports retain provenance.
- CLI integrations request structured proposals and do not use bypass-permission flags. Official Skydive login is not scraped or reverse engineered.
