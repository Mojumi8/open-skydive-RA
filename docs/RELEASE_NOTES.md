# open-skydive-RA 0.1.0 preview

An independent desktop research assistant, optimized first for engineering, circuits and computing. Original application code, English-first interface, selectable common languages and AI-generated branding. Architecture references and the researched repository catalog are listed in REFERENCES.md; required dependency notices remain intact.

## Included

- Cloud/Chinese/local model endpoints and installed Codex/Claude CLI proposals.
- Opt-in phrase-based voice with API/local Whisper, terminology hints and emergency stop.
- Independent research-browser input, shared primary desktop observation and annotations.
- Crossref/arXiv search, saved papers/BibTeX, accessible PDF download and text extraction.
- Seven reviewed engineering recipes, real SPICE-table CSV extraction, data-derived SVG plots, conceptual image API, file/screen monitors.
- Versioned workspace artifacts, provenance, local session archives and folder-specific conversation context.
- MCP server/client and an experimental installed official-service-client preset.

## Builds and evidence

Linux x64 AppImage/deb and Windows x64 NSIS/zip are prepared. The Linux helper baseline is glibc2.39 (Ubuntu24.04 or compatible/newer). Windows builds are cross-built and unsigned; native behavior has not been tested. macOS has source, entitlements and CI configuration, without a native/signing/notarization run.

60 unit/integration checks and19 source desktop scenarios passed. The Linux unpacked application has also been exercised with the Chromium sandbox enabled; see VALIDATION.md and the accompanying release manifest for final package-specific evidence. Codex account-backed execution and Claude local protocol-fixture execution are recorded separately.

Use GETTING_STARTED.md for setup and PLATFORMS.md for compatibility. Provide your own model accounts/weights, optional speech environment and engineering programs. No proprietary Skydive core is bundled. Native Wayland input, scanned-PDF OCR, dedicated commercial EDA/CAD adapters, direct instrument control and full-duplex speech-model streaming are outside this preview.

## 中文交付说明

优先优化了电路与计算机科研：网表分析、KiCad 检查、Notebook 复现、代码测试、实验日志监控、文献与图表。先选择研究目录，再配置自己的模型 API、本地服务或已登录的 CLI。语音需要独立配置识别 API，或安装可选本地 Whisper。

Linux 已做实际桌面验证；Windows 提供安装器和便携压缩包，仍需要 Windows 实机检查；macOS 提供源码及构建配置，需要 Mac 构建和权限验证。新建会话会归档讨论，切换目录隔离上下文，恢复历史不会重放操作。桌面控制共用系统鼠标，独立输入目前用于内置研究浏览器。

紧急停止为 Ctrl/⌘ + Alt + Shift + S；实际注册的快捷键见诊断。隐藏窗口后已开启的语音会继续监听，可通过顶部麦克风状态按钮或紧急停止关闭。
