<div align="center">

# dsh-tianshu-tui

**High-Performance Interactive Terminal UI Plugin for Official [DeepSeek Harness (`dsh`)](https://github.com/deepseek-ai/deepseek-harness)**

≤16ms First-Token Streaming · Inline Red/Green Diff Approvals · Live Subagent & Todo Bands · Clipboard Vision · `Esc×2` Time-Travel Rewind · 16 Live Themes

[![npm](https://img.shields.io/npm/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![GitHub release](https://img.shields.io/github/v/release/Primordial-Order/dsh-tianshu-tui?include_prereleases)](https://github.com/Primordial-Order/dsh-tianshu-tui/releases)
[![dsh host](https://img.shields.io/badge/dsh-0.4.0--rc.1-0ea5e9)](https://www.npmjs.com/package/@deepseek-ai/dsh)
[![Node](https://img.shields.io/node/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Website](https://img.shields.io/badge/website-tianshuharness.com-0f766e)](https://tianshuharness.com/)
[![Upstream](https://img.shields.io/badge/upstream-Tianshu--harness-181717?logo=github)](https://github.com/Primordial-Order/Tianshu-harness)
[![Forum](https://img.shields.io/badge/forum-tianshu.club-2563eb)](https://tianshu.club/)

**[30-Second Install](#30-second-install)** · **[Live Demo](#live-demo)** · **[Core Capabilities](#core-capabilities)** · **[Presentation-Only Contract](#presentation-only-contract)** · **[Everyday Commands](#everyday-commands)** · **[16 Built-in Themes](#16-built-in-themes)** · **[Docs](#documentation)** · **[中文](README.md)**

</div>

![dsh-tianshu-tui live demo in Warp](docs/promo-demo.gif)

<div align="center">

**[🎬 Watch Full 60fps Warp Product Showcase (HD MP4)](https://github.com/Primordial-Order/dsh-tianshu-tui/releases/download/v1.0.0-rc.12/promo-warp.mp4)** · **[View HD Hero Snapshot](docs/promo.png)**

</div>

`dsh-tianshu-tui` is an interactive terminal UI plugin purpose-built for the official **DeepSeek Harness (`dsh`)**. Powered by a lightweight single-writer ANSI rendering engine, it upgrades official `dsh` with ≤16ms first-token streaming Markdown, inline structured diff approvals, a unified subagent & workflow activity band, inline clipboard image previews, two-stage conversation + file time-travel rewind, LSP diagnostics, and 16 live-preview themes — **without running a shadow agent loop or injecting hidden prompts or tools**.

---

## 30-Second Install

### Option 1: One-Click Installer & Launcher (Recommended)

Checks Node.js / pnpm, wires an isolated `tui` profile for official `dsh`, and launches right into the terminal UI:

```sh
# macOS / Linux
bash <(curl -fsSL https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.sh)
```

```powershell
# Windows PowerShell
powershell -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.ps1 | iex"
```

> Install without launching: append `--no-launch` on macOS / Linux, or clone the repo on Windows and run `powershell -ExecutionPolicy Bypass -File scripts\install-tui.ps1 -NoLaunch`.

### Option 2: Manual Setup via Official `dsh` CLI

```sh
# 1. Add the plugin to an isolated tui profile (leaves your default Web/CLI profile untouched)
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 plugin --profile tui add @huiliyi37/dsh-tianshu-tui

# 2. Launch official dsh with the tui profile
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 --profile tui
```

The default **TIANSHU · 天枢** welcome screen (`star`) features a purple whale. In a 116×30 color terminal, it shows a pixel-art title and two columns of shortcuts. At 80×24, it shows a smaller whale and a single column of shortcuts. Smaller windows and terminals without color use a text-only layout. Your saved welcome style and theme still apply.

Type `/key` to configure your model API key. Press `Ctrl+P` to open the command palette. To quit, press `Ctrl+Q` or type `/exit`.

<details>
<summary><strong>Requirements, Host Compatibility Gate (engines.dsh), and Troubleshooting</strong></summary>

| Component | Validated Version |
|---|---|
| **Node.js** | `>=24.9.0` |
| **Package Manager** | [`pnpm`](https://pnpm.io/installation) for installing plugins into host profiles (enable via `corepack enable`); **repository development & CI use `npm` with `package-lock.json` as the sole lockfile** |
| **Official Host** | `@deepseek-ai/dsh@0.4.0-rc.2` (`engines.dsh` accepts the full `>=0.4.0-rc.1 <0.5.0-0` patch line) |
| **This Plugin** | `@huiliyi37/dsh-tianshu-tui@1.0.0-rc.12` |

- Install commands pin the end-to-end validated `@deepseek-ai/dsh@0.4.0-rc.2` build rather than a moving tag so you never boot an untested host/plugin pair; patch bumps within the `0.4.0` line require no matching plugin release.
- If a stale global `dsh` binary triggers `ERR_FS_EISDIR`, or npm 11 runs out of heap resolving the host tree, use the `pnpm dlx` commands above. See [Getting Started](docs/getting-started.en.md) for clean-environment recipes and troubleshooting.

</details>

---

## Live Demo

Recorded live inside **Warp**, the showcase above walks through a complete coding loop in a single session:

1. **Pixel-Whale Cockpit & `@` Context Completion**: Instant startup readiness check (`API Key ✓ · Git ✓`), `@` fuzzy path completion, and automatic file-context expansion.
2. **≤16ms First-Token Streaming & Collapsible Thinking**: Synchronous first-delta frame merge, `Ctrl+O` live reasoning expand/collapse, and real-time bottom metrics (**cache hit rate e.g. `97%` · context watermark · tokens · elapsed time**).
3. **Inline Red/Green Diff Approvals & Mode Cycling**: Structured inline diffs render directly above the input rail before edits apply, backed by a 6-tier decision gradient and `Shift+Tab` cycling (`normal → plan → always-approve`).
4. **Fuzzy Command Palette, 16 Live Themes & Time-Travel Rewind**: `Ctrl+P` searches 40 domain-grouped commands; `/theme` repaints the entire historical transcript in milliseconds; double-pressing `Esc` opens two-stage conversation + file rollback.

---

## Core Capabilities

| Pillar | How It Upgrades Official `dsh` |
|---|---|
| **⚡ Sub-Frame Streaming & Reasoning Clarity** | Single-writer ANSI engine with synchronous first-delta flush (≤16ms first-character latency); streaming Markdown, syntax-highlighted code fences, LaTeX-to-Unicode math rendering, `Ctrl+O` collapsible thinking, live prompt-cache hit rates, and per-model cost breakdowns (`/cost`). |
| **🛡️ Inline Diff Approvals & Autonomy Modes** | Pending edits render red/green structured diffs inline (Bash tools show `$ command` previews + hazard callouts); 6-tier decision keys (`y` once · `p` allow command prefix · `t` remember tool · `a` session allow-all · `n` deny · `f` deny with steering feedback); `Shift+Tab` mode cycling. |
| **🎛️ Multi-Agent, Todo & Mid-Turn Control** | Unified activity band above the composer tracks `◐ N subagents · M workflows` with live tool/token/time counters alongside `/todos` sticky cards; supports local message queuing while running (`↑` recalls), `Ctrl+T` / `/steer` non-disruptive steering, `Ctrl+Enter` interrupt-and-send, and `/btw` side queries. |
| **⏪ Time-Travel Session Workspace** | Double-tap `Esc` when idle (or `/rewind`) for two-stage rollback (conversation truncation + optional file revert); `/fork` lossless branching, `Ctrl+S` / `/session` grouped picker, `/scroll` full-screen searchable transcript viewer, `/compact` context compaction, and `/export` to Markdown. |
| **🖼️ Native Terminal Vision & IDE-Grade Input** | `Ctrl+V` pastes clipboard images with inline half-block pixel previews (direct pass-through for vision models, automatic vision-bridge fallback for text models, plus [`vision-ask`](vision-ask/README.md) follow-up interrogation); `@` fuzzy path completion, `/` command + skill menu (`🧭`), Fish-style ghost history, full optional Vim modal editing, built-in LSP diagnostics, and `/remember` project memory. |
| **🎨 16 Live-Preview Themes & Universal Fallback** | `/theme` picker previews palettes live on arrow navigation and repaints historical messages on confirm, plus `~/.dsh-tui/themes/*.json` custom themes with WCAG contrast checks; degrades gracefully across truecolor, 16-color, `NO_COLOR`, wide CJK glyphs, and narrow terminals. |

---

## Presentation-Only Contract

`dsh-tianshu-tui` strictly honors a **Presentation-Only Plugin** boundary on top of official DeepSeek Harness:

- **Zero Core Hijacking**: Never runs a second agent loop, never injects private prompts, hidden tools, or shadow context, and never mutates model request payloads — agent intelligence and behavior stay 100% identical to upstream `dsh`.
- **Single Event-Stream Truth**: Live streaming turns, theme repaints, and restored sessions all project through the exact same session event bridge.
- **Explicit Service Degradation**: When optional host services are absent, panels display a clear explanation and setup hint instead of failing silently or blocking startup.

See the [Architecture Guide](docs/architecture.en.md) and [ADAPTER.md](ADAPTER.md) for full layer and service contract details.

---

## Everyday Commands

### Common Commands

| Command | Action |
|---|---|
| `/session` | Open grouped session picker, or create, list, switch, and restore sessions |
| `/fork` · `/rewind` | Branch history to explore an alternative, or roll back conversation + file edits |
| `/model` · `/effort` | Interactively switch session model and reasoning effort (`S` saves startup default) |
| `/preset` | Inspect or switch official `standard` / `code` (PTC) / `minimal` / `cordis` presets |
| `/status` · `/todos` · `/tasks` · `/subagents` | Inspect goals, sticky todo cards, background jobs, and subagent delegation trees |
| `/theme` · `/density` · `/info` | Live-switch 16 themes, compact tool cards, and footer telemetry density |
| `/welcome` | Show the current welcome style. Choose `/welcome star` (default purple whale), `/welcome blue` (blue whale), or `/welcome retro` (classic little whale). The change takes effect on the next launch. |
| `/key` · `/doctor` · `/lsp` · `/mcp` | Configure provider API keys, run terminal diagnostics, inspect LSP & MCP tools |
| `/scroll` · `/compact` · `/export` | Search full transcript history, compact context, or export Markdown |

See the [Interaction Guide](docs/interaction.en.md) for all 40 slash commands, approval keys, Vim bindings, and terminal protocols (press `Ctrl+P` anytime for the fuzzy command palette or `Ctrl+.` for the live keymap overlay).

<details>
<summary><strong>⌨️ Expand Full Keyboard Shortcut Reference (23 Shortcuts)</strong></summary>

### Keyboard Shortcuts

| Key | Action |
|---|---|
| `Enter` | Send |
| `Shift+Enter` | Newline (or `\`+Enter to continue) |
| `Ctrl+N` | New session |
| `Ctrl+S` | Restore the most recent session |
| `Ctrl+Q` | Quit (same as `/exit`) |
| `Ctrl+P` | Command palette |
| `Ctrl+.` | Full keymap |
| `Ctrl+F` / `Ctrl+R` | History search; `n`/`N` next, `p`/`P` previous |
| `Ctrl+O` | Expand/collapse the latest reasoning block |
| `Ctrl+E` | Edit the input line with `$EDITOR` |
| `Ctrl+T` | Steer the active turn |
| `Ctrl+Enter` | Interrupt the active turn and send the draft (requires kitty keyboard protocol) |
| `Ctrl+C` | Interrupt the active turn; double-press on idle empty input to exit |
| `Ctrl+V` | Paste a clipboard image, falling back to text |
| `Alt+W` | Copy the selection to the system clipboard via OSC52 |
| `Shift+Tab` | Cycle normal → plan → always-approve |
| `Tab` | `@` path completion; accept the slash-menu selection |
| `Ctrl+U` | Delete to line start |
| `↑`/`↓` | Input history; menu selection; empty-input ↑ takes back a queued message |
| `PageUp`/`PageDown` | Slash-menu paging |
| `Esc` | Close a panel or cancel a question; double-press when idle to rewind |
| `t` | Approval card: remember this tool for the session |
| `a` | Approval card: allow for this session |

</details>

---

## 16 Built-in Themes

Run `/theme` inside the TUI to live-preview palettes with `↑`/`↓` (`Enter` applies to the current session; `S` saves as your startup default):

| Style Family | Built-in Palettes |
|---|---|
| **Modern Pro Dark** | **graphite** (ice-cyan neutral default) · **cobalt** (cool oklch neutral) · **slate** (low-glare teal) · **midnight** (GitHub dark) · **antigravity** (crisp azure) |
| **Celestial & Eastern Star-Chart** | **tianshu** (ink-black, star-gold & vermilion) · **ziwei** (imperial purple & cinnabar) · **observatory** (five-element star grey) · **starfield** (nebula violet) · **dawn** (morning star blue-gold) |
| **Classic & High-Contrast** | **claude** (classic warm amber) · **gemini** (indigo-violet & aurora mint) · **cyberpunk** (high-contrast neon) · **pastel** (soft low-saturation) |
| **Light Terminal Friendly** | **paper** (daylight paper white with darkened semantic tokens) · **light-ansi** (pure 16-color light terminal palette) |

See [Themes](docs/themes.en.md) for palette details and custom JSON theme authoring.

---

## Updating & Release Notes

npm installs check for updates automatically on startup (disable via `DSH_TUI_SKIP_UPDATE=1`). You can also run `/update` to check manually or `/changelog` to read release notes in-app:

```sh
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.2 plugin --profile tui add @huiliyi37/dsh-tianshu-tui
```

Current release: **[`1.0.0-rc.12`](https://github.com/Primordial-Order/dsh-tianshu-tui/releases/tag/v1.0.0-rc.12)** (validated on official host `@deepseek-ai/dsh@0.4.0-rc.2`, Cordis `~4.3.0`). Introduces the refreshed TUI visual design (balanced 44-column ASCII title tier for CJK terminals with explicit `dsh-tianshu-tui` identity and green readiness checks, theme-linked composer rails with embedded `◈ plan` / `⚡ auto` mode pills, clean `● normal` / `◈ plan` / `⚡ auto` footer badges, sleek `━─` context meters, semantic top-bar hierarchy, and `✓` tool cards with `+N −M` inline diff stat badges), building on full `0.4.0` host contract support and `engines.dsh` self-update safety. Full history in [CHANGELOG.md](CHANGELOG.md).

> **Upgrading from `1.0.0-rc.10` or earlier**: this release targets the `0.4.0` host line — update your `dsh` launch and install commands from `@deepseek-ai/dsh@0.2.2-rc.5` to `@deepseek-ai/dsh@0.4.0-rc.2` (or rerun the one-click installer above).

---

## Documentation

| Document | What It Covers |
|---|---|
| [Getting Started](docs/getting-started.en.md) | Installation, launch, clean isolated profiles, and troubleshooting |
| [Interaction Guide](docs/interaction.en.md) | All 40 commands, keybindings, approval panels, and input mechanics |
| [Configuration](docs/configuration.en.md) | Assembly options, environment variables, presets, and persisted preferences |
| [Themes](docs/themes.en.md) | 16 built-in palettes, custom JSON palettes, and terminal color fallbacks |
| [Plugin Ecosystem](docs/plugins.en.md) | Companion [`vision-ask`](vision-ask/README.md) plugin and extension hooks |
| [Architecture](docs/architecture.en.md) · [Adapter Contract](ADAPTER.md) | Rendering layers, event projections, host service dependencies, and boundaries |
| [VS Code](docs/vscode.en.md) | Recommended settings for the VS Code integrated terminal |
| [Contributing](CONTRIBUTING.en.md) · [Developing](DEVELOPING.md) | Offline local dev (`./scripts/dev.sh`), architecture guards, and release pipeline |

## Known Limitations & Contributing

- **Current Scope**: Follow-up image interrogation via `ask_image` requires the companion [`vision-ask`](vision-ask/README.md) plugin (basic image submission and vision bridging do not); LSP servers start lazily and retain the first session's `rootUri` across session switches; upstream `schedule` currently depends on Web `sessionController` and is not mounted in TUI mode.
- **Contributing**: Issues and pull requests are welcome! Read the [Contribution Guide](CONTRIBUTING.en.md) first and verify all four gates before submitting:

```sh
npm run lint && npm run typecheck && npm test && npm run build
```

## Official Site, Community & Ecosystem

| Official Channels | About |
|---|---|
| **[Tianshu Harness Website](https://tianshuharness.com/)** | Official overview, feature tour, and updates |
| **[Tianshu-harness Upstream](https://github.com/Primordial-Order/Tianshu-harness)** | Upstream terminal renderer source, issues, and roadmap |
| **[Tianshu Forum](https://tianshu.club/)** | User discussions, workflow tips, and Q&A |

| DeepSeek Harness Ecosystem | About |
|---|---|
| [dshfind](https://dshfind.com/zh) | DeepSeek Harness Chinese learning and plugin directory |
| [dsh-web-ui](https://github.com/zhu1090093659/dsh-web-ui) | DSH Web UI plugins and skin collection |
| [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) | Claude Code-style fullscreen terminal plugin |
| [deepseek-harness-ux](https://github.com/ayuanwong/deepseek-harness-ux) | Focused progress and automatic history folding for long tasks |
| [DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar) | Sidebar workbench for files, terminals, Git, and subagents |
| [DSH Desktop](https://github.com/anywhere-labs/deepseek-harness-desktop) | Community desktop client with remote task control |
| [dsh-whale-report](https://github.com/SenmuuuuW/dsh-whale-report) | Session, cost, tool-call, and risk analytics reports |

## License & Provenance

Open source under [Apache-2.0](LICENSE). The terminal rendering engine evolved from the author's [Tianshu-harness](https://github.com/Primordial-Order/Tianshu-harness) project and continues to advance for the official `dsh` plugin ecosystem. See [SOURCE-MAP.md](SOURCE-MAP.md) and [NOTICE](NOTICE) for file-level provenance and modification records.
