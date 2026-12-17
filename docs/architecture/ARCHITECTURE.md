# Architecture

```mermaid
flowchart LR
  U[Typed or spoken instruction] --> V[Opt-in VAD and ASR]
  U --> A[Bounded research agent]
  V --> A
  O[Shared screen or independent browser] --> A
  P[API / local endpoint / installed CLI] <--> A
  A --> C[Validated action proposal]
  C --> G[Local review policy]
  G --> T[Research tools]
  T --> W[Versioned workspace and provenance]
  T --> B[Sandboxed research browser]
  T --> N[Native input helper and annotations]
  T --> E[Connected external MCP tools]
  E --> G
  T --> A
```

## Boundaries

`src/` contains the React renderer. It has no Node integration. A fixed `RAApi` preload bridge exposes specific IPC methods; main-process handlers accept only the application’s main frame. Remote research pages are a separate sandboxed session, without the preload bridge, with media permissions denied.

`electron/core/` owns settings, credential storage, workspace validation, model protocols, bounded history, action schemas and the agent lifecycle. The model proposes one validated action per step. Review policy is enforced in code, not by the model. An action cannot approve itself. Stop aborts inference/subprocess work, declines pending review and clears monitors. Session-only automation is reduced after Stop/restart.

`electron/services/` implements literature, PDF retrieval/text extraction, actual-data SVG figures, fixed engineering recipes, images, monitoring, speech, the independent browser and MCP interoperability. Model inputs label external content as untrusted. Model-step history has a48000-character JSON budget; large write payloads are summarized with path/hash instead of erasing the tool’s result identity. Session audit events are bounded to600 entries and8million serialized characters; actual artifacts retain their full contents. Workspace paths reject traversal and symlinks; writes preserve existing files under versioned names.

`native/` is an independent JSON-line helper. Linux input uses original ctypes bindings to system X11/XTEST. Windows/macOS use the input library behind the same request shape. PDF extraction uses pypdf. Optional local speech runs as a separate persistent Python worker and caches its model in memory. Credentials are never passed as helper arguments.

The research browser dispatches events into its own web contents. It does not move the OS pointer. Native desktop input uses the shared OS pointer. Screenshot-pixel coordinates are mapped into the native primary monitor geometry; X11 RandR offsets/fractional scaling are accounted for, with a display-scale fallback. Desktop annotations use a transparent, click-through window; they are not a second OS pointer.

## Data and credentials

The app data directory holds settings, saved citation metadata and the bounded current session log. Archived sessions and their searchable index live under the private app-data `sessions/` directory, separate from workspace files. Starting a session or changing research folders archives the current conversation; restore requires the matching folder and never executes recorded actions. A session-change lock blocks concurrent model/MCP tasks while the archive and settings are being changed. API credentials are stored separately using OS encryption where a secure backend exists. The Linux plaintext fallback is deliberately not used for persistence. Without a secure backend, keys remain in process memory and must be re-entered after restart. The selected research folder holds source files and generated artifacts; simulator/plot/image provenance is adjacent to its output.

Screen frames and microphone chunks are not written to the research folder by default. Audio chunks are transmitted only to the configured speech endpoint or a local worker, and temporary audio files are removed afterward. Screenshots are transmitted only to an image-enabled model during an explicitly shared observation/task. API keys configured in Settings are not inserted into model prompts or exports.

## MCP directions

- **Server:** `--mcp` exposes status, observation, bounded actions and stop over stdio. A random token and private local socket/Windows named pipe connect it to the already-open desktop app. The token is not an OpenAI/Claude credential and never appears in model output.
- **Client:** explicitly connect installed stdio tool servers. Tool schemas are discovered rather than guessed. Calls go through local review, and supported form elicitation goes back to a local form. URL-mode elicitation is declined; the external program must handle its own sign-in separately. Delegated engines perform their own internal actions and retain their own control policy.

The official-service bridge is an optional connection to an independently installed client. This repository does not contain the proprietary Skydive engine or a reverse-engineered account/token adapter.

## Current limits

Primary desktop display only; X11 native input on Linux; full-duplex real-time audio models and native Wayland input are not implemented. Voice is phrase-based. Renderer background throttling is disabled so VAD continues when hidden. Generation-scoped capture and cancellation reject stale permission/recorder/transcription callbacks. Optional vocabulary hints reach API prompts and local Whisper initial prompts. Scanned-document OCR, direct physical instrument/VISA control, and dedicated commercial EDA/CAD adapters are outside the current implementation. Windows/macOS require native verification and packaging, not just TypeScript compilation.
