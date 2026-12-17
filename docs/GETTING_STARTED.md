# First session / 首次使用

open-skydive-RA is a development preview. English is the default; change the interface language in Settings → Workspace & control. See PLATFORMS.md and VALIDATION.md for tested capabilities.

1. Open a research folder. Start with a copy of the provided examples to explore the workflows. Packaged apps include them under `resources/examples` (macOS: app bundle `Contents/Resources/examples`); source checkouts use the root `examples/` directory.
2. Open Settings → Model connections. Choose an installed local model, your API provider, or an installed/signed-in Codex or Claude CLI. Enter the actual model ID and test the connection. API accounts and model weights are not included.
3. Ask a concrete question, such as “Inspect my RC netlist and propose an AC analysis” or “Find recent work on low-noise amplifiers with a verifiable DOI.”
4. Review proposed actions. Outputs and source/provenance records appear in Artifacts. Existing file names are versioned.
5. Enable screen sharing only when you want desktop context. The independent browser has its own input; native desktop actions share the system pointer.
6. To speak, configure a speech API or install optional local Whisper in Settings → Voice, add useful terminology in Vocabulary hints, then toggle the microphone. Automatic submission is optional; otherwise edit the transcript before sending.

New session archives the discussion. Open Session history (clock icon below the composer) to restore it in the same research folder. Folder changes start a fresh conversation. Hiding the app keeps enabled voice listening active; use Stop microphone or emergency stop to end it.

**Emergency stop:** Ctrl/⌘ + Alt + Shift + S. The actual registered shortcut is shown in diagnostics, with a fallback if the preferred key is unavailable. Stop clears monitors and session-only desktop assistance.

## Linux installation

The AppImage is portable on hosts that support its runtime and Chromium sandbox. On Ubuntu with restricted unprivileged user namespaces, prefer the Debian package: its standard installer provides an application-scoped AppArmor profile. Install through the operating system's package installer, then launch open-skydive-RA from the application menu. Do not disable AppArmor globally or make an arbitrary copy of the app setuid.

Native desktop input requires an X11 session. On Wayland use the independent browser; screen observation depends on the desktop's capture permissions. Local speech additionally needs an available Python3.11–3.13 installation before using the in-app optional-runtime installer.

## 中文快速开始

1. 打开一个研究目录，可先复制 examples 中的电路、数据或 Notebook 示例。
2. 设置 → Model connections：配置你自己的模型 API、本地模型服务，或已登录的 Codex / Claude CLI，然后测试连接。
3. 输入明确任务，例如“检查 RC 网表，先做 AC 分析，再解释截止频率”，或“查找 2024 年后的低噪声放大器文献，保留 DOI”。
4. 检查并批准拟执行操作；在 Artifacts 查看结果及来源记录。现有文件会保留，重名输出使用新版本。
5. 需要桌面辅助时再开启屏幕共享和桌面控制。独立浏览器拥有独立输入；本机桌面控制共用系统鼠标。
6. 语音设置中配置识别 API，或安装可选的本地 Whisper 运行环境；可在 Vocabulary hints 填写电路术语、软件名，再点击麦克风。可先编辑识别文本，也可选择自动发送。

新建会话前会自动归档。输入框下方的历史会话按钮可恢复同一目录的讨论，不会重放操作；切换目录会开始新的上下文。隐藏窗口后，已开启的语音仍会监听，请通过顶部麦克风状态按钮或紧急停止关闭。

紧急停止：Ctrl/⌘ + Alt + Shift + S。Linux 本机输入需要 X11。Windows 包由 Linux 交叉构建，仍需 Windows 实机检查；macOS 提供源码和构建配置，权限及签名行为需要 Mac 检查。程序不会附带模型账号、商业工程软件或硬件仪器驱动。
