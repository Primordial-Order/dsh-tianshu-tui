# dsh-tianshu-tui

**Turn DeepSeek Harness into a complete, fluid coding workspace in your terminal.**

[![npm](https://img.shields.io/npm/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![GitHub release](https://img.shields.io/github/v/release/Primordial-Order/dsh-tianshu-tui?include_prereleases)](https://github.com/Primordial-Order/dsh-tianshu-tui/releases)
[![Node](https://img.shields.io/node/v/@huiliyi37/dsh-tianshu-tui.svg)](https://www.npmjs.com/package/@huiliyi37/dsh-tianshu-tui)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)
[![Website](https://img.shields.io/badge/website-tianshuharness.com-0f766e)](https://tianshuharness.com/)
[![Upstream](https://img.shields.io/badge/upstream-Tianshu--harness-181717?logo=github)](https://github.com/Primordial-Order/Tianshu-harness)
[![Forum](https://img.shields.io/badge/forum-tianshu.club-2563eb)](https://tianshu.club/)

[中文](README.md) · English

![dsh-tianshu-tui terminal interface](docs/promo.png)

`dsh-tianshu-tui` is an interactive terminal UI plugin for the official [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness). Its lightweight, purpose-built ANSI renderer delivers streaming Markdown, tool cards, session restore and rewind, image and vision bridging, LSP diagnostics, 16 themes, and a complete slash-command and keyboard interface.

It is a **presentation-only plugin**: agent state comes from the session event stream. It does not run a second agent loop or silently inject its own prompts or tools.

## What you get

| Capability | What it enables |
|---|---|
| **Fluid conversations and tool views** | Streaming Markdown, collapsible reasoning, grouped parallel tools, structured diffs, turn timing, and token metrics |
| **A complete session workspace** | Restore, switch, fork, rewind, and export sessions; queue messages while running or steer the active turn |
| **Efficient input** | Slash menu, `@` path completion, history search, multi-line paste, external editor, and optional Vim keybindings |
| **Images and vision** | Paste and preview images inline; vision models receive them directly, while text-only models can use a vision bridge |
| **Agent control panels** | Approval diffs, plan mode, goals, tasks, skills, subagents, and workflow state in one place |
| **A customizable development environment** | 16 themes, LSP diagnostics, project memory, MCP browsing, and live model/reasoning-effort switching |

## Quickstart

### Requirements

| Component | Currently validated version |
|---|---|
| Node.js | `>=24.9.0` |
| Package manager | [`pnpm`](https://pnpm.io/installation) installs the plugin (the host profile resolves its dependencies; enable with `corepack enable`). **Repo development and CI use `npm`; `package-lock.json` is the only lockfile** |
| DeepSeek Harness | `@deepseek-ai/dsh@0.4.0-rc.1` (current npm `latest` and `next` channel version) |
| This plugin | `@huiliyi37/dsh-tianshu-tui@1.0.0-rc.11` |

> This plugin's `engines.dsh` declares `>=0.4.0-rc.1 <0.5.0-0` (the `0.4.0` patch line); the install commands pin `0.4.0-rc.1`, the version validated for this branch, instead of following a moving tag so the host never runs an untested pair. Within the `0.4.0` patch line no matching plugin release is needed. This package is not a standalone CLI.

### One-click install (recommended)

The installer checks Node/pnpm, installs the official CLI, wires the plugin, and launches it:

```sh
# macOS / Linux
bash <(curl -fsSL https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.sh)
```

```powershell
# Windows PowerShell
powershell -ExecutionPolicy Bypass -Command "irm https://raw.githubusercontent.com/Primordial-Order/dsh-tianshu-tui/main/scripts/install-tui.ps1 | iex"
```

To install without launching, append `--no-launch` on macOS/Linux. On Windows, clone the repository and run `powershell -ExecutionPolicy Bypass -File scripts\install-tui.ps1 -NoLaunch`.

### Manual install

```sh
# 1. Add the plugin to an isolated tui profile
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.1 plugin --profile tui add @huiliyi37/dsh-tianshu-tui

# 2. Launch
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.1 --profile tui
```

Follow the first-run guide to configure an API key, or enter `/key`. The **dsh-tianshu-tui** welcome screen confirms a successful install. Quit with `Ctrl+Q` or `/exit`.

> If an old global `dsh` causes `ERR_FS_EISDIR`, or npm 11 runs out of heap while installing the large host dependency tree, use the `pnpm dlx` commands above. See [Getting started](docs/getting-started.en.md) for alternative setups and troubleshooting.

## Everyday commands

### Common commands

| Command | Action |
|---|---|
| `/session` | Create, list, switch, or restore sessions |
| `/fork` · `/rewind` | Explore a branch or roll back to a previous message boundary |
| `/model` · `/effort` | Switch the current session's model and reasoning effort |
| `/preset` | Inspect or switch standard / PTC / minimal / creative presets |
| `/status` · `/tasks` · `/subagents` | Inspect goals, tasks, and subagent state |
| `/theme` · `/density` | Change the theme or compact rendering |
| `/scroll` · `/export` | Browse the full transcript or export Markdown |

### Keyboard shortcuts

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

See the [interaction guide](docs/interaction.en.md) for every command, approval action, Vim binding, and terminal-protocol detail.

## Updating

npm installs check for updates at startup. You can also run `/update` inside the TUI. Set `DSH_TUI_SKIP_UPDATE=1` to disable the startup check.

```sh
pnpm dlx @deepseek-ai/dsh@0.4.0-rc.1 plugin --profile tui add @huiliyi37/dsh-tianshu-tui
```

Current release: **[`1.0.0-rc.11`](https://github.com/Primordial-Order/dsh-tianshu-tui/releases/tag/v1.0.0-rc.11)**, adapted to host `0.4.0-rc.1`. This release moves `engines.dsh` and host peers to `>=0.4.0-rc.1 <0.5.0-0` (Cordis `~4.3.0`), drops the retired upstream `dsh-workflow*` entries, aligns session forking (`agents.createFromData`) and the `compaction` / `jobs` / `permissionPresets` service seams, checks remote `engines.dsh` before startup self-updates, unblocks pnpm 12 `pnpm dlx` interactive build prompts in the installer scripts, and refines Markdown list-item glyphs and metrics cache-hit silence thresholds.

> **Upgrading from `1.0.0-rc.10` or earlier**: because this release targets the `0.4.0` host line, update your `dsh` launch and install commands from `@deepseek-ai/dsh@0.2.2-rc.5` to `@deepseek-ai/dsh@0.4.0-rc.1` (or rerun the one-click installer above).

Upgrade by running `/update` and restarting, or rerun the `plugin add` command above. See [CHANGELOG.md](CHANGELOG.md) for the full release history, or run `/changelog` inside the TUI.

## Documentation

| Document | What it covers |
|---|---|
| [Getting started](docs/getting-started.en.md) | Installation, launch, clean environments, and troubleshooting |
| [Interaction](docs/interaction.en.md) | Commands, keybindings, panels, and input methods |
| [Configuration](docs/configuration.en.md) | Assembly options, environment variables, presets, and runtime settings |
| [Themes](docs/themes.en.md) | Built-in palettes, custom colors, and terminal fallbacks |
| [Plugin ecosystem](docs/plugins.en.md) | Companion plugins and extension points |
| [Architecture](docs/architecture.en.md) · [Adapter contract](ADAPTER.md) | Layers, event flow, service dependencies, and presentation boundaries |
| [VS Code](docs/vscode.en.md) | Running in the VS Code terminal |
| [Contributing](CONTRIBUTING.en.md) · [Developing](DEVELOPING.md) | Local development, build, test, and release workflows |

## Design principles

- **Event-driven**: all rendered state derives from session events; live rendering and restored transcripts share the same bridge.
- **Presentation boundaries**: no private prompt, tool, or context surfaces, and no direct mutation of agent request bodies.
- **Explicit degradation**: missing optional host services produce an actionable message instead of a blank panel or a startup failure.
- **Terminal-friendly**: supports narrow screens, 16-color terminals, and `NO_COLOR`, with handling for wide CJK text, long output, and streaming refreshes.

See the [architecture guide](docs/architecture.en.md) and [ADAPTER.md](ADAPTER.md) for implementation details and boundary constraints.

## Known limitations

- Re-interrogating images with `ask_image` requires the companion [`vision-ask`](vision-ask/README.md) plugin; basic image submission and vision bridging do not.
- LSP servers start lazily but may remain resident in large repositories; `rootUri` follows the first session's working directory after a session switch.
- Upstream schedule depends on the Web `sessionController`, so this TUI does not mount that tool surface yet.

## Contributing

Issues and pull requests are welcome. Read the [contribution guide](CONTRIBUTING.en.md) first, then run:

```sh
npm run typecheck
npm test
npm run build
```

## Official site and community

| Destination | About |
|---|---|
| **[Tianshu Harness website](https://tianshuharness.com/)** | Official website and project overview |
| **[Tianshu-harness upstream](https://github.com/Primordial-Order/Tianshu-harness)** | Upstream source code, issues, and releases |
| **[Tianshu forum](https://tianshu.club/)** | User discussions, experience sharing, and support |

## Community ecosystem

| Project | About |
|---|---|
| [dshfind](https://dshfind.com/zh) | Chinese DeepSeek Harness learning and plugin community |
| [dsh-web-ui](https://github.com/zhu1090093659/dsh-web-ui) | DSH Web UI plugins and skins |
| [dsh-TUI](https://github.com/ccch1mneyyy/dsh-TUI) | Claude Code-style fullscreen terminal plugin |
| [deepseek-harness-ux](https://github.com/ayuanwong/deepseek-harness-ux) | Focused progress and automatic history folding for long tasks |
| [DSH-better-sidebar](https://github.com/omdsh-dev/DSH-better-sidebar) | Sidebar workbench for files, terminals, Git, and subagents |
| [DSH Desktop](https://github.com/anywhere-labs/deepseek-harness-desktop) | Community desktop client with remote task control |
| [dsh-whale-report](https://github.com/SenmuuuuW/dsh-whale-report) | Session, cost, tool-call, and risk reports |

## License and provenance

Open source under [Apache-2.0](LICENSE). The terminal renderer evolved from the author's [Tianshu-harness](https://github.com/Primordial-Order/Tianshu-harness). See [SOURCE-MAP.md](SOURCE-MAP.md) and [NOTICE](NOTICE) for file-level provenance and modification notices.
