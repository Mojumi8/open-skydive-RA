# Reference projects and sources

Snapshot researched 2026-12-17. This is the reference list requested for open-skydive-RA. Application code and branding were authored for this project; candidate application code has not been copied into the current implementation. Dependencies retain their own licenses and notices.

## Architecture and interaction references

| Project | License reported at review | What informed this implementation |
|---|---|---|
| [Freefall](https://github.com/walidboulanouar/freefall) | MIT | Separate planning/execution, local voice options, model adapters, visible intervention |
| [DeskDive](https://github.com/lymvista/DeskDive) | MIT OR Apache-2.0 | Review gates, click-through annotations, MCP interoperability, platform diagnostics |
| [Open-Skydive](https://github.com/Anil-matcha/open-skydive) | MIT | Model-agnostic desktop assistant product shape |
| [OpenSky](https://github.com/saadkamal/opensky) | MIT | Cross-platform API/local/CLI connection patterns |
| [AmphionLive](https://github.com/AmphionTeam/AmphionLive) | Apache-2.0 | Full-duplex voice research direction; this release uses a separate VAD/transcription/task pipeline |
| [localdive](https://github.com/EschatiaLabs/localdive) | Apache-2.0 | Local-first voice and model setup |
| [Agent S](https://github.com/simular-ai/Agent-S) | Apache-2.0 | Observation/action/verification as separate stages |
| [UI-TARS Desktop](https://github.com/bytedance/UI-TARS-desktop) | Apache-2.0 | Cross-platform GUI agent workflow and model/tool separation |
| [Cua](https://github.com/trycua/cua) | MIT | Isolated computer/browser environments |
| [Browser Use](https://github.com/browser-use/browser-use) | MIT | Prefer document structure and observed elements over coordinate guessing |

## Unofficial clients connected to the official service

| Project | Reported license | Research conclusion |
|---|---|---|
| [Freefall independent client](https://github.com/colonelpanic8/freefall) | MIT | Different repository from the similarly named alternative above; uses account/service-specific protocol |
| [OpenDyv](https://github.com/OttoOps/opendyv) | Apache-2.0 | Interoperability experiment around the official service; upstream protocol and account access can change |
| [Ripcord](https://github.com/INotSleep/ripcord) | MIT | Windows WebRTC/H.264 client; upstream explicitly describes its interface as undocumented |

These are unofficial clients. The current app provides an optional stdio MCP adapter and an installed OpenDyv preset; generic tool discovery, local review and nested confirmation forms have been tested against a fixture. A real official-service session remains unverified. The app also uses documented model APIs, local inference endpoints and the user's installed Codex/Claude CLI. It does not extract account tokens or contain the proprietary Skydive engine. Official Skydive behavior is described in [OpenAI's product documentation](https://learn.chatgpt.com/docs/features/skydive).

## Complete researched catalog

The earlier 516-entry repository catalog is preserved as [reference-catalog.csv](research/reference-catalog.csv). It includes alternatives, frameworks, clients/tools, robotics, resources and entries requiring verification. A catalog entry is not an endorsement or evidence of production quality. Repository-level deduplication retains distinct derivatives; ordinary forks were not exhaustively enumerated. It cannot guarantee every repository on GitHub.

The catalog has204 candidate alternatives,27 related frameworks,9 official-service clients,45 tools,13 robotics experiments,27 resources and191 entries awaiting classification/verification. There are no duplicate repository names after case folding.152 entries have no recorded license; do not treat those as verified open-source reuse candidates. Nine selected reference repositories were rechecked via GitHub metadata; the dated [snapshot](research/reference-snapshot.json) records the limited scope. GitHub's detected license is not a substitute for reading all license files.

## Primary implementation documentation

- [Electron security](https://www.electronjs.org/docs/latest/tutorial/security), [desktop capture](https://www.electronjs.org/docs/latest/api/desktop-capturer), [web contents](https://www.electronjs.org/docs/latest/api/web-contents), [clipboard](https://www.electronjs.org/docs/latest/api/clipboard)
- [Codex non-interactive mode](https://learn.chatgpt.com/docs/non-interactive-mode), [Claude CLI reference](https://code.claude.com/docs/en/cli-reference)
- [MCP TypeScript SDK](https://github.com/modelcontextprotocol/typescript-sdk), [server guide](https://modelcontextprotocol.io/docs/develop/build-server)
- [Crossref REST](https://www.crossref.org/documentation/retrieve-metadata/rest-api/), [arXiv API](https://info.arxiv.org/help/api/user-manual.html)
- [KiCad CLI](https://docs.kicad.org/10.0/en/cli/cli.html), [ngspice control language](https://ngspice.sourceforge.io/ngspice-control-language-tutorial.html), [nbconvert](https://nbconvert.readthedocs.io/en/stable/execute_api.html)
- [faster-whisper](https://github.com/SYSTRAN/faster-whisper), [pypdf text extraction](https://pypdf.readthedocs.io/en/stable/user/extract-text.html), [XTEST API](https://www.x.org/releases/current/doc/libXtst/xtestlib.html)
