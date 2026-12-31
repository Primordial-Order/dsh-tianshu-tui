<div align="center">

# dsh-tianshu-tui

**官方 [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness) 的高性能交互式终端 UI 插件**

≤16ms 首字流式渲染 · 内联红绿 Diff 审批 · 子代理/待办实时状态带 · 剪贴板图片识图 · 双击 `Esc` 时间回溯 · 16 套实时主题

[![npm](https://img.shields.io/npm/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![GitHub release](https://img.shields.io/github/v/release/Primordial-Order/dsh-tianshu-tui?include_prereleases)](https://github.com/Primordial-Order/dsh-tianshu-tui/releases)
[![dsh host](https://img.shields.io/badge/dsh-0.4.0--rc.1-0ea5e9)](https://www.npmjs.com/package/@deepseek-ai/dsh)
[![Node](https://img.shields.io/node/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![dshfind](https://dshfind.com/api/badge/Primordial-Order/dsh-tianshu-tui?lang=zh)](https://dshfind.com/zh/plugins/Primordial-Order/dsh-tianshu-tui?ref=badge)
[![官网](https://img.shields.io/badge/website-tianshuharness.com-0f766e)](https://tianshuharness.com/)
[![上游项目](https://img.shields.io/badge/upstream-Tianshu--harness-181717?logo=github)](https://github.com/Primordial-Order/Tianshu-harness)
[![论坛](https://img.shields.io/badge/forum-tianshu.club-2563eb)](https://tianshu.club/)

**[30 秒安装](#30-秒安装)** · **[实机演示](#实机演示)** · **[核心能力](#核心能力)** · **[纯展示层契约](#纯展示层契约)** · **[常用操作](#常用操作)** · **[16 套主题](#16-套内置主题)** · **[文档导航](#文档导航)** · **[English](README.en.md)**

</div>

![dsh-tianshu-tui Warp 实机演示](docs/promo-demo.gif)

<div align="center">

**[🎬 观看 Warp 60fps 全能力实机宣传片（高清 MP4）](https://github.com/Primordial-Order/dsh-tianshu-tui/releases/download/v1.0.0-rc.12/promo-warp.mp4)** · **[查看实机高清头图](docs/promo.png)**

</div>

`dsh-tianshu-tui` 是专为官方 **DeepSeek Harness (`dsh`)** 打造的终端交互层插件。通过自研轻量单写层 ANSI 渲染引擎，为官方 `dsh` 赋予毫秒级流式 Markdown、内联结构化 Diff 审批、多子代理实时活动带、终端图片内联预览、两阶段会话/文件时间回溯、LSP 诊断以及 16 套实时换肤主题——**不篡改官方 agent 循环，不私塞任何隐藏 Prompt 或工具**。

---

## 30 秒安装

### 方式一：一键脚本安装并启动（推荐）

自动检查 Node.js / pnpm 环境、装配独立 `tui` profile 并直接进入终端界面：

```sh
# macOS / Linux
bash <(curl -fsSL https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.sh)
```

```powershell
# Windows PowerShell
powershell -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.ps1 | iex"
```

> 仅安装不立即启动：macOS / Linux 在末尾追加 `--no-launch`；Windows 克隆仓库后执行 `powershell -ExecutionPolicy Bypass -File scripts\install-tui.ps1 -NoLaunch`。

### 方式二：通过官方 `dsh` CLI 手动装配

```sh
# 1. 将插件装入独立的 tui profile（不影响默认 Web / CLI profile）
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 plugin --profile tui add @huiliyi37/dsh-tianshu-tui

# 2. 启动官方 dsh 的 TUI 模式
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 --profile tui
```

首次启动默认显示 **TIANSHU · 天枢** 紫鲸欢迎页（`star`）。彩色终端在 116×30 下显示像素标题与双列快捷键，在 80×24 下显示小紫鲸与单列快捷键。更小的窗口或无色终端会显示文字版。已保存的欢迎页风格和主题继续生效。

输入 `/key` 配置模型 API Key，按 `Ctrl+P` 打开命令面板，按 `Ctrl+Q` 或输入 `/exit` 退出。

<details>
<summary><strong>环境要求、版本兼容门（engines.dsh）与排障提示</strong></summary>

| 组件 | 当前验证版本 |
|---|---|
| **Node.js** | `>=24.9.0` |
| **包管理器** | 装插件用 [`pnpm`](https://pnpm.io/installation)（宿主 profile 解析依赖，可经 `corepack enable` 启用）；**本仓开发与 CI 用 `npm`，`package-lock.json` 为唯一锁文件** |
| **官方宿主** | `@deepseek-ai/dsh@0.4.0-rc.2`（`engines.dsh` 兼容整条 `>=0.4.0-rc.1 <0.5.0-0` 补丁线） |
| **本插件** | `@huiliyi37/dsh-tianshu-tui@1.0.0-rc.12` |

- 安装命令显式钉死经端到端验证的 `@deepseek-ai/dsh@0.4.0-rc.2`，防止跨线漂移运行未验证组合；同一 `0.4.0` 补丁线内宿主更新无需等待本包重发。
- 若 PATH 上残留旧版全局 `dsh` 报 `ERR_FS_EISDIR`，或 npm 11 解析大依赖树触发 OOM，请始终使用上方 `pnpm dlx` 命令。更多排障方式见 [快速开始文档](docs/getting-started.md)。

</details>

---

## 实机演示

上方在 **Warp** 终端实机录制的演示涵盖单次会话内的完整工程闭环：

1. **像素鲸鱼座舱与上下文补全**：启动即检视 API Key / Git 分支就绪态，`@` 键触发路径模糊补全并展开文件摘要。
2. **≤16ms 首字流式与思考折叠**：首个文本 delta 同步穿透渲染，`Ctrl+O` 随时展开或收起推理过程，底栏实时刷新 **缓存命中率（如 `缓存 97%`）· 上下文水位 · token 用量 · 耗时**。
3. **内联红绿 Diff 审批与权限热切**：文件改动执行前在输入轨上方直接渲染结构化红绿 Diff，支持六档审批梯度；`Shift+Tab` 秒切 `normal → plan → always-approve`。
4. **全局命令面板、16 套主题热重放与时间回溯**：`Ctrl+P` 模糊检索 40 条分域命令；`/theme` 毫秒级整屏重绘历史对话配色；空闲连按两次 `Esc` 打开两阶段会话与文件回滚面板。

---

## 核心能力

| 维度 | 给官方 `dsh` 带来的交互升级 |
|---|---|
| **⚡ 毫秒级流式与推理透视** | 自研单写层 ANSI 渲染管线，首个文本 delta 同步帧合并（首字可见延迟 ≤16ms）；支持流式 Markdown、语法高亮代码块、LaTeX 公式 Unicode 转写、`Ctrl+O` 推理块折叠，以及实时缓存命中率与按模型分桶成本估算（`/cost`）。 |
| **🛡️ 内联 Diff 审批与模式流转** | 挂起工具调用内联红绿 Diff 预览，Bash 类工具附命令预览与高危命令警示；提供 `y` 允许一次、`p` 命令前缀免审、`t` 记住工具、`a` 会话全放行、`n` 拒绝、`f` 拒绝并附反馈即时纠偏六档决策梯度；`Shift+Tab` 三态循环。 |
| **🎛️ 多代理、待办与在途控制** | 输入轨上方统一活动带集中展示 `◐ N 子代理 · M 工作流` 实时工具数、token 与耗时，联动 `/todos` 动态待办卡；运行中提交自动进本地队列（空输入 `↑` 可取回），支持 `Ctrl+T` / `/steer` 不中断转向、`Ctrl+Enter` 打断并插队发送、`/btw` 后台侧问。 |
| **⏪ 时间机器级会话工作区** | 空闲双击 `Esc`（或 `/rewind`）触发「会话截断 + 可选文件修改回退」两阶段时间回溯；支持 `/fork` 分叉探索、`Ctrl+S` / `/session` 分组恢复、`/scroll` 全屏搜索浏览长转录、`/compact` 上下文压缩与 `/export` 导出 Markdown。 |
| **🖼️ 终端多模态与 IDE 级输入** | `Ctrl+V` 直接粘贴剪贴板图片并在终端内半块像素内联预览（识图模型直通，纯文本模型自动走视觉桥，配合伴生插件 [`vision-ask`](vision-ask/README.md) 支持二次看图追问）；支持 `@` 路径补全、`/` 命令与技能混合菜单（`🧭` 标记）、Fish 式历史幽灵建议、完整可选 Vim 模态键位、内置 LSP 诊断与 `/remember` 项目记忆。 |
| **🎨 16 套实时主题与全终端兼容** | `/theme` 选择器上下移动即时预览，确认后整屏历史转录重绘换肤，支持 `~/.dsh-tui/themes/*.json` 自定义主题与 WCAG 对比度检测；自动适配真彩、16 色、`NO_COLOR`、中文宽字符与窄屏终端。 |

---

## 纯展示层契约

`dsh-tianshu-tui` 严格遵守**纯展示层插件（Presentation-Only Plugin）**架构边界：

- **零侵入官方 Agent 内核**：不运行第二套 agent 循环，不注册私有 Prompt、工具或隐藏上下文面，不改写发往大模型的任何请求体——模型拿到的上下文与官方 `dsh` 完全一致。
- **单一事件流同源驱动**：实时流式渲染、主题热重放与历史会话恢复共享同一套会话事件流转录桥，杜绝展示态与持久态分叉。
- **可选服务显式降级**：宿主未挂载某项可选服务时，面板直接给出原因与装配提示，绝不静默空白或阻断启动。

架构分层与宿主契约细节见 [架构文档](docs/architecture.md) 与 [ADAPTER.md](ADAPTER.md)。

---

## 常用操作

### 常用命令

| 命令 | 作用 |
|---|---|
| `/session` | 打开分组会话选择器，或新建、列出、切换、恢复会话 |
| `/fork` · `/rewind` | 分叉当前历史探索新方案，或两阶段回退会话与文件修改 |
| `/model` · `/effort` | 交互式切换当前会话模型与推理等级（`S` 设为启动默认） |
| `/preset` | 查看或切换 `standard` / `code` (PTC) / `minimal` / `cordis` 官方预设 |
| `/status` · `/todos` · `/tasks` · `/subagents` | 查看全局目标、待办卡片、后台任务与子代理委派树 |
| `/theme` · `/density` · `/info` | 实时切换 16 套主题、紧凑工具卡与底栏信息密度 |
| `/welcome` | 查看当前欢迎页风格。输入 `/welcome star`（默认紫鲸）、`/welcome blue`（蓝鲸）或 `/welcome retro`（复古小鲸鱼）切换，下次启动生效 |
| `/key` · `/doctor` · `/lsp` · `/mcp` | 配置供应商 API Key、运行终端环境诊断、查看 LSP 诊断与 MCP 工具 |
| `/scroll` · `/compact` · `/export` | 全屏检索完整转录、压缩会话上下文，或导出 Markdown |

完整 40 条 slash 命令、审批操作、Vim 键位与终端协议说明见 [交互手册](docs/interaction.md)（TUI 内随时按 `Ctrl+P` 打开命令面板或按 `Ctrl+.` 查看键位表）。

<details>
<summary><strong>⌨️ 点击展开完整快捷键速查表（23 项）</strong></summary>

### 快捷键

| 按键 | 作用 |
|---|---|
| `Enter` | 发送 |
| `Shift+Enter` | 换行（或 `\`+Enter 续行） |
| `Ctrl+N` | 新会话 |
| `Ctrl+S` | 恢复最近会话 |
| `Ctrl+Q` | 退出（同 `/exit`） |
| `Ctrl+P` | 命令面板 |
| `Ctrl+.` | 完整键位表 |
| `Ctrl+F` / `Ctrl+R` | 历史搜索；`n`/`N` 下一个，`p`/`P` 上一个 |
| `Ctrl+O` | 展开/收起最近推理块 |
| `Ctrl+E` | 用 `$EDITOR` 编辑输入行 |
| `Ctrl+T` | 中轮转向 |
| `Ctrl+Enter` | 打断当前回合并立即发送草稿（需 kitty 键盘协议） |
| `Ctrl+C` | 打断在途回合；空闲空输入时双击退出 |
| `Ctrl+V` | 粘贴剪贴板图片，无图时粘贴文本 |
| `Alt+W` | 经 OSC52 把选区复制到系统剪贴板 |
| `Shift+Tab` | 循环 normal → plan → always-approve |
| `Tab` | `@` 路径补全；接受 slash 菜单选中项 |
| `Ctrl+U` | 删除到行首 |
| `↑`/`↓` | 输入历史；菜单打开时为选择；空输入 ↑ 取回排队消息 |
| `PageUp`/`PageDown` | slash 菜单翻页 |
| `Esc` | 关闭面板或取消提问；空闲双击打开 rewind |
| `t` | 审批卡：本会话内记住此工具 |
| `a` | 审批卡：本会话放行 |

</details>

---

## 16 套内置主题

在 TUI 中输入 `/theme` 即可通过方向键实时预览切换（`Enter` 仅当前会话生效，`S` 设为启动默认）：

| 风格取向 | 内置主题 |
|---|---|
| **专业现代暗色** | **graphite**（石墨冰青，专业默认） · **cobalt**（钴蓝冷调） · **slate**（冷静板岩） · **midnight**（GitHub 暗黑） · **antigravity**（天青冷调） |
| **东方星图美学** | **tianshu**（玄夜墨色 + 星金朱砂） · **ziwei**（帝星紫微） · **observatory**（五色星辰） · **starfield**（星空星座） · **dawn**（启明星晨曦） |
| **经典与高对比个性** | **claude**（橘黄经典） · **gemini**（星云微光 + 极光薄荷） · **cyberpunk**（赛博霓虹） · **pastel**（温和粉彩） |
| **浅色终端友好** | **paper**（纸白亮色，全语义色加深降亮） · **light-ansi**（纯净 16 色亮底适配） |

详细色卡与自定义主题规范见 [主题文档](docs/themes.md)。

---

## 更新与版本动态

从 npm 安装的插件会在启动时自动检查新版本（设 `DSH_TUI_SKIP_UPDATE=1` 可关闭），也可在 TUI 内执行 `/update` 手动检查、`/changelog` 阅读更新日志：

```sh
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 plugin --profile tui add @huiliyi37/dsh-tianshu-tui
```

当前版本：**[`1.0.0-rc.12`](https://github.com/Primordial-Order/dsh-tianshu-tui/releases/tag/v1.0.0-rc.12)**（适配官方宿主 `@deepseek-ai/dsh@0.4.0-rc.2`，Cordis `~4.3.0`）。本版带来全链路新版 TUI 视觉设计（中文终端立体标题平衡与 `dsh-tianshu-tui` 明确插件标识、16 套主题联动的顶轨模式胶囊输入座舱、清晰互斥的 `● normal` / `◈ plan` / `⚡ auto` 三态徽标、纤细 `━─` 指标进度条、顶栏语义分色，以及 `✓` 工具卡与内联 Diff `+N −M` 红绿统计徽标），同时承接 `0.4.0` 宿主线全部契约适配与跨线 `engines.dsh` 自更新保护。完整历史见 [CHANGELOG.md](CHANGELOG.md)。

> **从 `1.0.0-rc.10` 及更早版本升级提示**：本版面向宿主 `0.4.0` 线，升级插件时请同步将启动与安装命令中的宿主版本从 `@deepseek-ai/dsh@0.2.2-rc.5` 更新为 `@deepseek-ai/dsh@0.4.0-rc.2`（或重跑上方一键安装脚本）。

---

## 文档导航

| 文档 | 内容 |
|---|---|
| [快速开始](docs/getting-started.md) | 安装、启动、干净环境隔离与常见故障排查 |
| [交互手册](docs/interaction.md) | 全部 40 条命令、快捷键、审批面板与输入特性 |
| [配置指南](docs/configuration.md) | 装配选项、环境变量、预设与运行时偏好持久化 |
| [主题与配色](docs/themes.md) | 16 套内置调色板、自定义 JSON 主题与终端降级机制 |
| [插件生态](docs/plugins.md) | [`vision-ask`](vision-ask/README.md) 等伴生插件与扩展接缝 |
| [架构设计](docs/architecture.md) · [适配契约](ADAPTER.md) | 渲染管线分层、事件流投影、宿主服务依赖与展示层边界 |
| [VS Code 集成](docs/vscode.md) | 在 VS Code 集成终端中的最佳配置 |
| [贡献指南](CONTRIBUTING.md) · [开发说明](DEVELOPING.md) | 本地离线联调（`./scripts/dev.sh`）、架构守护测试与发布流水线 |

## 已知限制与参与贡献

- **已知边界**：`ask_image` 二次图片追问需装配同仓伴生插件 [`vision-ask`](vision-ask/README.md)（基础识图与视觉桥不依赖它）；LSP 服务采用懒启动，切换会话时 `rootUri` 沿用首个会话目录；上游 `schedule` 依赖 Web `sessionController`，当前 TUI 暂未挂载。
- **参与贡献**：欢迎提交 Issue 与 PR！动手前请阅读 [贡献指南](CONTRIBUTING.md)，提交前确保四门禁全绿：

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

## 官网、社区与生态

| 官方入口 | 说明 |
|---|---|
| **[天枢 Harness 官网](https://tianshuharness.com/)** | 项目介绍、功能导览与最新动态 |
| **[Tianshu-harness 上游项目](https://github.com/Primordial-Order/Tianshu-harness)** | 终端渲染核心上游源码、Issue 与版本演进 |
| **[天枢论坛](https://tianshu.club/)** | 使用交流、工作流经验分享与问题答疑 |

| DeepSeek Harness 社区生态 | 简介 |
|---|---|
| [dshfind](https://dshfind.com/zh) | DeepSeek Harness 中文学习与插件导航社区 |
| [dsh-web-ui](https://github.com/zhu1090093659/dsh-web-ui) | DSH Web UI 插件与主题皮肤合集 |
| [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) | Claude Code 风格全屏终端插件 |
| [deepseek-harness-ux](https://github.com/ayuanwong/deepseek-harness-ux) | 长任务进度聚焦与历史自动折叠 |
| [DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar) | 文件、终端、Git 与子代理侧边栏工作台 |
| [DSH Desktop](https://github.com/anywhere-labs/deepseek-harness-desktop) | 社区桌面客户端与远程任务控制 |
| [dsh-whale-report](https://github.com/SenmuuuuW/dsh-whale-report) | 会话、成本、工具调用与风险复盘报告 |

## 许可与来源

基于 [Apache-2.0](LICENSE) 许可开源。终端渲染核心源自作者的 [Tianshu-harness](https://github.com/Primordial-Order/Tianshu-harness) 项目并针对官方 `dsh` 插件架构持续演进，文件级来源与修改记录见 [SOURCE-MAP.md](SOURCE-MAP.md) 与 [NOTICE](NOTICE)。
