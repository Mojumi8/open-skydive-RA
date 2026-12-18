# open-skydive-RA 0.1.0 交付说明

2026-12-18。项目已完成本轮开发和验证；应用构建源版本为 `ac9f20fca7a44d8816437d239bfe203a06e30005`。源码 ZIP、Linux 和 Windows 包保持同一构建版本；后续主分支另含发布文档、CI/测试适配，以及 macOS CI 发现的本地 socket 路径长度修复。macOS 从源码运行请使用当前主分支。

## 文件与启动

项目根目录的 `release/` 包含 Linux x64 的 `.deb`、AppImage，Windows x64 的 NSIS 安装器、便携 ZIP，以及对应 source ZIP。先读 `release/START_HERE.md`；`SHA256SUMS` 和 `release-manifest.json` 可核对文件完整性与源版本。公共仓库：[Mojumi8/open-skydive-RA](https://github.com/Mojumi8/open-skydive-RA)；安装包见 [v0.1.0 Release](https://github.com/Mojumi8/open-skydive-RA/releases/tag/v0.1.0)。GitHub 下载版 Windows 安装器名为 `open-skydive-RA-Setup-0.1.0.exe`，与本机含空格文件名的安装器字节相同。

本机 Ubuntu 优先正常安装 `.deb`；helper 的最低基线是 glibc 2.39。原生桌面控制使用 X11；Wayland 可先使用内置研究浏览器。自动化检查在现有开发会话的 AppArmor 上下文中开启 Chromium 沙箱；普通后台服务中直接运行未安装的解包程序触发过沙箱辅助程序配置错误。Debian 包所附应用范围配置已通过解析器干运行，但未实际安装。不要全局关闭 AppArmor 或给任意复制文件设置特权。

首次启动：选择研究目录 → 在 Settings 配置自己的 API、本地模型服务或已安装并登录的 Codex/Claude CLI → 测试连接 → 开始任务。桌面图像理解需要支持图像的模型。语音需另外配置识别 API 或安装可选本地 Whisper；自动发送默认关闭。使用者提供模型账号、软件授权及项目所需依赖。详见 [GETTING_STARTED.md](GETTING_STARTED.md)。

## 本轮可用功能

- 本地/OpenAI 兼容/Anthropic/Ollama 接口，国产模型可编辑预设，Codex/Claude CLI；每次任务使用有步骤上限的观察、提议、审核、执行流程。
- 内置独立输入的研究浏览器、原生桌面观察/操作与标注、紧急停止。**原生桌面输入共用系统光标**；Linux 外部客户端私有桌面预设尚未验证真实服务连接。
- 语音 VAD、API/本地识别、术语提示、可选唤醒词和语音回复；后台监听状态可见，紧急停止可关闭捕获。
- Crossref/arXiv 文献检索、BibTeX、可访问 PDF 下载和文本提取；实验日志/桌面变化监控、研究假设规划、可复现文件与会话记录。
- 电路/计算机方向七条固定审核流程：ngspice、KiCad DRC/ERC/SPICE 导出、Jupyter、pytest、Icarus Verilog 编译；CSV 数据作图、概念图 API 与来源记录。
- 英文默认界面，可切换中/日/德/西/法语常用界面和工作流；部分技术设置仍为英文。原创建图的 logo、应用图标和主视觉已随包提供。

MATLAB/Simulink、LTspice、射频、CAD/CAE、CFD 和测量框架已整理接入方式与边界，见 [工程软件调研](research/ENGINEERING_SOFTWARE.md)。这些软件中尚未实现专用适配器的项目支持通用桌面/文件/脚本辅助。物理仪器控制、原生 Wayland 输入、扫描 PDF OCR 和全双工语音模型流不在本版实现范围。

## 验证与平台边界

67 项单元/集成检查、最终 Linux 包 21 项桌面回归通过。七条工程流程均使用实际程序执行。另完成 200 任务压力检查，以及最终同一安装包的 **12 小时隔离持续运行检查：144 次监控任务、432 次本地协议模型请求、12 次界面重载**；144 个输出及来源哈希再次核对通过，五份构建文件 SHA256 均通过。[完整验证](VALIDATION.md)、[持续运行原始报告](validation/soak-result.json)、[审计](validation/soak-audit.json)。

Linux 已实际执行验证；Windows 是交叉构建及静态检查，尚未实机运行；macOS 提供源码、权限配置和 CI 构建矩阵，尚未原生构建、签名或实机验证。CI 配置不等于已运行远程 CI。物理麦克风/扬声器、商业软件适配和真实官方服务会话尚未验证。

实际登录的 Codex CLI 已完成 RC 电路阅读与截止频率计算；Claude CLI 的图像/流协议通过本地模拟服务检查，没有调用 Claude 账号推理。国产/云模型预设需要自行配置账号后验证。

## 参考与源码

[参考项目分类](REFERENCES.md)及 [516 条仓库目录](research/reference-catalog.csv)区分候选、工具、框架与未核实项目；不代表 GitHub 全量，也不代表全部已确认开源许可。项目未包含专有 Skydive 核心，采用原创实现的同类工作循环。依赖需要的许可证与第三方声明保留于 docs/licenses 和 THIRD_PARTY_NOTICES.md。

构建与开发请读根目录 README.md 和 [平台说明](PLATFORMS.md)。使用 Node 24/npm 10+；可选本地语音使用 Python 3.11–3.13。source ZIP 精确对应发布构建，后补的最终验证文档位于当前项目与 release 目录。

Post-publication status / 发布后检查：[Public repository and hosted CI](PUBLISHING.md)。Linux/macOS hosted builds passed; Windows has one remaining MCP stdio test failure. These later results do not change the frozen installer hashes.
