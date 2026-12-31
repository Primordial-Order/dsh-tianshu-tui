/**
 * command-palette — Ctrl+P 命令面板 / Tab 命令菜单（纯状态机 + 渲染）。
 *
 * 数据源 = SlashCommandRegistry（getCommands 现取，插件扩展后可见）；
 * 分组 = SlashCommand.category（命令注册时携带；未标注归「其他」）；
 * 过滤 = 名称/描述子串 + 名称子序列，前缀优先；状态机 open/type/backspace/move/close。
 * 键位路由收敛在本类 handleKey（scroll-pager 范式：'close'|'handled'），
 * 装配方（TuiApp）只做 activate/deactivate/rerender 与 commit 结果分流。
 * 两种确认模式：
 * - backfill（Ctrl+P，缺省）：Enter 回填 `/name ` 到输入框，用户续写参数。
 * - execute（Tab 空输入框打开，#31 参考 Claude Code）：Enter 直接执行 `/name`
 *   无参语义（/model /theme /session 无参即打开对应选择器），省去输入命令一步。
 */
import { stripVTControlCharacters } from 'node:util'
import type { SlashCommand } from './commands/registry.js'
import { color, isColorSuppressed, paintBackground } from './engine/ansi.js'
import type { OverlayKeyResult } from './engine/overlay-engine.js'
import { useAsciiGlyphs } from './term-caps.js'
import { STAR_COLORS, type RivetTheme } from './theme.js'
import { displayWidth, truncateToDisplayWidth } from './width.js'

/** 面板条目：命令名（不含 `/` 前缀）+ 描述 + 可选参数提示 + 分组名。 */
export interface PaletteEntry {
  name: string
  description: string
  argsHint?: string
  /** 分组名（浏览可发现性）；缺省归「其他」。 */
  group?: string
  /** 已绑定的操作键，优先于右栏分类展示。 */
  shortcut?: string
}

/** 分组渲染顺序（稳定排序；表外组名追加到尾部）。 */
export const PALETTE_GROUP_ORDER: readonly string[] = ['会话', '配置', '认证', '面板', '技能', '其他']

/** 未分组条目（外部插件命令等）的兜底组名。 */
export const PALETTE_FALLBACK_GROUP = '其他'

/** 面板状态：开合 + 查询串 + 选中下标（指向过滤后列表）。 */
export interface PaletteState {
  open: boolean
  query: string
  selected: number
}

/** 状态机输入事件（move 的 count = 过滤后可见条目数，由调用方计算）。 */
export type PaletteEvent =
  | { type: 'open' }
  | { type: 'close' }
  | { type: 'type'; char: string }
  | { type: 'backspace' }
  | { type: 'move'; delta: number; count: number }

/**
 * 初始面板状态（关闭、空查询、选中第 0 项）。
 * @returns 初始状态。
 */
export function emptyPaletteState(): PaletteState {
  return { open: false, query: '', selected: 0 }
}

/**
 * SlashCommand → 面板条目（分组取命令注册时携带的 category；未标注归「其他」）。
 * @param commands - 注册表命令列表。
 * @returns 面板条目（argsHint 缺省时不带该字段；group 恒有值）。
 */
export function toPaletteEntries(commands: readonly SlashCommand[]): PaletteEntry[] {
  return commands.map(c => ({
    name: c.name,
    description: c.description,
    group: c.category ?? PALETTE_FALLBACK_GROUP,
    ...(c.argsHint === undefined ? {} : { argsHint: c.argsHint }),
  }))
}

function isSubsequence(query: string, name: string): boolean {
  let i = 0
  for (const ch of name) {
    if (ch === query[i]) i++
    if (i === query.length) return true
  }
  return i === query.length
}

/**
 * 模糊过滤：名称/描述子串 + 名称子序列；前缀优先排序；大小写不敏感。
 * @param entries - 全部条目。
 * @param query - 查询串（trim 后为空则返回全部）。
 * @returns 过滤排序后的条目。
 */
export function filterPalette(entries: readonly PaletteEntry[], query: string): PaletteEntry[] {
  const q = query.trim().toLowerCase()
  if (!q) return [...entries]
  const hit: PaletteEntry[] = []
  const tail: PaletteEntry[] = []
  for (const e of entries) {
    const name = e.name.toLowerCase()
    const desc = e.description.toLowerCase()
    if (name.startsWith(q)) hit.push(e)
    else if (name.includes(q) || desc.includes(q) || isSubsequence(q, name)) tail.push(e)
  }
  return [...hit, ...tail]
}

/**
 * 过滤后可见条目（selected 指向过滤列表下标）。
 * @param state - 面板状态（取 query）。
 * @param entries - 全部条目。
 * @returns 过滤后条目。
 */
export function paletteVisibleEntries(state: PaletteState, entries: readonly PaletteEntry[], star = false): PaletteEntry[] {
  if (!star) return filterPalette(entries, state.query)
  const query = searchText(state.query)
  if (!query.trim()) return [...entries]
  // 搜索时展开已注册的无参会话操作。浏览时仍保持原注册顺序，↑↓ 和 Enter
  // 始终使用渲染时的同一条目序列。switch 需要会话 ID，不做直接执行项。
  const options = entries.flatMap(entry => {
    if (entry.name !== 'session' || entry.group !== '会话') return [entry]
    const args = entry.argsHint?.split(' ')[0]?.split('|') ?? []
    const rows = [entry]
    if (args.includes('new')) rows.push({ name: 'session new', description: '新建会话', group: '会话', shortcut: 'Ctrl+N' })
    if (args.includes('list')) rows.push({ name: 'session list', description: '查看会话列表', group: '会话' })
    return rows
  })
  return filterPalette(options, query)
}

function searchText(text: string): string {
  return text.replace(/^\//, '')
}

/**
 * 折叠一个事件进入面板状态（纯函数）：open 重置查询与选中、type 追加字符并
 * 归零选中、move 在 [0, count-1] 内夹紧移动。
 * @param state - 当前状态。
 * @param event - 输入事件。
 * @returns 新状态。
 */
export function applyPaletteEvent(state: PaletteState, event: PaletteEvent): PaletteState {
  switch (event.type) {
    case 'open':
      return { ...state, open: true, query: '', selected: 0 }
    case 'close':
      return { ...state, open: false }
    case 'type':
      return { ...state, query: state.query + event.char, selected: 0 }
    case 'backspace':
      return { ...state, query: [...state.query].slice(0, -1).join(''), selected: 0 }
    case 'move': {
      // count = 过滤后可见条目数（调用方计算；0 → 无项可选中，selected 归 0）
      const maxIndex = Math.max(0, event.count - 1)
      const next = state.selected + event.delta
      return { ...state, selected: Math.max(0, Math.min(next, maxIndex)) }
    }
  }
}

/**
 * 回填文本：`/name `（含尾随空格，用户续写参数）。
 * @param entry - 选中条目。
 * @returns 回填到输入框的文本。
 */
export function paletteCommitText(entry: PaletteEntry): string {
  return `/${entry.name} `
}

interface PaletteLayout {
  execute?: boolean
  header?: readonly string[]
}

/**
 * overlay 渲染：头 + 条目（选中 ▶ 高亮、宽度截断）+ 底部键位提示；滚动窗口跟随选中。
 * @param state - 面板状态。
 * @param entries - 全部条目（内部按 query 过滤）。
 * @param width - 可用显示宽度（条目按此截断）。
 * @param height - 可用行数（头尾各占一行，其余给条目窗口）。
 * @param theme - 主题（取语义色）。
 * @returns 渲染行数组（含 ANSI）。
 */
export function renderCommandPalette(
  state: PaletteState,
  entries: readonly PaletteEntry[],
  width: number,
  height: number,
  theme: RivetTheme,
  layout: PaletteLayout = {},
): string[] {
  if (theme.star) return renderStarPalette(state, entries, width, height, theme, layout)
  const visible = filterPalette(entries, state.query)
  const lines: string[] = [color('命令面板', theme.brandColor, { bold: true })]
  if (visible.length === 0) {
    lines.push(color('无匹配', theme.muted))
  } else {
    const bodyHeight = Math.max(1, height - 2)
    const sel = Math.max(0, Math.min(state.selected, visible.length - 1))
    // 稳定组序展开为行（组标题 + 条目行）；条目行携带其在 visible 中的下标。
    const rows: Array<{ kind: 'header'; text: string } | { kind: 'entry'; index: number; entry: PaletteEntry }> = []
    const byGroup = new Map<string, number[]>()
    for (let i = 0; i < visible.length; i++) {
      const g = visible[i]!.group ?? PALETTE_FALLBACK_GROUP
      const list = byGroup.get(g)
      if (list === undefined) byGroup.set(g, [i])
      else list.push(i)
    }
    const groups: string[] = []
    for (const g of PALETTE_GROUP_ORDER) {
      if (byGroup.has(g)) groups.push(g)
    }
    for (const g of byGroup.keys()) {
      if (!groups.includes(g)) groups.push(g)
    }
    for (const g of groups) {
      rows.push({ kind: 'header', text: g })
      for (const i of byGroup.get(g)!) {
        rows.push({ kind: 'entry', index: i, entry: visible[i]! })
      }
    }
    // 滚动窗口：选中条目所在行保持可见（组标题随行滚动，不单独计数）。
    const selRow = rows.findIndex(r => r.kind === 'entry' && r.index === sel)
    const start = Math.max(0, selRow - bodyHeight + 1)
    for (const row of rows.slice(start, start + bodyHeight)) {
      if (row.kind === 'header') {
        lines.push(color(truncate(`── ${row.text} ──`, width), theme.muted))
        continue
      }
      const isSel = row.index === sel
      const label = `/${row.entry.name}${row.entry.argsHint !== undefined ? ` ${row.entry.argsHint}` : ''}`
      const text = isSel ? `▶ ${label}` : `  ${label}`
      lines.push(isSel
        ? color(truncate(text, width), theme.primary, { bold: true })
        : color(truncate(text, width), theme.dim))
    }
  }
  lines.push(color('Enter 执行 · Esc 关闭', theme.muted))
  return lines
}

function truncate(text: string, width: number): string {
  let out = ''
  for (const ch of text) {
    if (displayWidth(out + ch) > width) break
    out += ch
  }
  return out
}

/** 注册表和技能描述可能含换行或终端转义，单个匹配项只能占一个逻辑行。 */
function plainCell(text: string): string {
  return stripVTControlCharacters(text).replace(/[\p{Cc}\p{Zl}\p{Zp}]+/gu, ' ')
}

function pad(text: string, columns: number): string {
  const shown = truncateToDisplayWidth(text, columns)
  return shown + ' '.repeat(Math.max(0, columns - displayWidth(shown)))
}

/** 搜索框末尾始终保留光标与最近输入的字符。 */
function queryTail(query: string, columns: number): string {
  if (columns <= 0) return ''
  if (displayWidth(query) <= columns) return query
  const reversed = [...query].reverse().join('')
  return [...truncateToDisplayWidth(reversed, columns)].reverse().join('')
}

/** 星鲸面板中心宽 86 列。短屏收回留白、标题和辅助信息，优先展示当前选中项。 */
function renderStarPalette(
  state: PaletteState, entries: readonly PaletteEntry[], width: number, height: number,
  theme: RivetTheme, layout: PaletteLayout,
): string[] {
  if (width <= 0 || height <= 0) return []
  const ascii = useAsciiGlyphs()
  const arrow = ascii ? '>' : '❯'
  const visible = paletteVisibleEntries(state, entries, true)
  const selected = Math.max(0, Math.min(state.selected, visible.length - 1))
  const panel = Math.min(86, width >= 40 ? width - 4 : width)
  const indent = ' '.repeat(Math.floor((width - panel) / 2))
  const spacious = height >= 23
  const lines = height >= 14 ? [...(layout.header ?? [])].slice(0, 3) : []
  const noColor = isColorSuppressed()
  const surface = noColor ? undefined : theme.surface
  const colors = surface ? STAR_COLORS : {
    fg: theme.primary, text: theme.secondary, muted: theme.muted, key: theme.brandColor,
    accent: theme.brandColor, bar: theme.dim, input: undefined, chip: undefined,
  }
  const add = (line: string, background?: string): void => {
    const content = background ? paintBackground(pad(line, panel), background) : truncateToDisplayWidth(line, panel)
    lines.push(indent + content)
  }
  const key = (s: string) => color(s, colors.key, { bold: true })
  const muted = (s: string) => color(s, colors.muted)
  const accent = (s: string) => color(s, colors.accent, { bold: true })
  const query = plainCell(searchText(state.query))
  if (spacious) lines.push('', '')
  if (height >= 4) {
    const title = accent(arrow + '  ') + color('命令面板', colors.fg, { bold: true })
    const shortcut = layout.execute ? 'Tab' : 'Ctrl+P'
    add(panel >= displayWidth(title) + shortcut.length + 2
      ? pad(title, panel - shortcut.length) + muted(shortcut) : title)
    if (spacious) lines.push('')
  }
  if (height >= 2) {
    const prefix = panel >= 10 ? ' / ' : ''
    const cursor = ascii ? '|' : '█'
    const tail = queryTail(query, panel - prefix.length - displayWidth(cursor))
    add(accent(prefix) + color(tail, colors.fg) + accent(cursor)
      + (query === '' && panel >= 24 ? muted(' 搜索命令或描述') : ''), colors.input)
    if (spacious) lines.push('')
  }
  if (height >= 10) {
    add(muted(query.trim() ? '匹配命令' : '全部命令'))
    if (spacious) lines.push('')
  }

  const footerRows = spacious ? 5 : height >= 3 ? 1 : 0
  const step = spacious ? 2 : 1
  const limit = Math.max(1, Math.ceil((height - lines.length - footerRows) / step))
  const start = Math.max(0, Math.min(selected - Math.floor(limit / 2), visible.length - limit))
  const rows = visible.slice(start, start + limit)
  if (rows.length === 0) add(muted('无匹配命令'))
  // 普通终端按「命令 / 说明 / 分类或快捷键」三列排版，窄屏逐级隐藏右栏和说明。
  const left = panel >= 30 ? 4 : 2
  const nameWidth = panel >= 30 ? Math.min(27, Math.max(16, Math.floor(panel / 3))) : panel - left
  const metaWidth = panel >= 56 ? 12 : 0
  const descWidth = Math.max(0, panel - left - nameWidth - metaWidth)
  for (const [i, entry] of rows.entries()) {
    if (spacious && i > 0) lines.push('')
    const active = start + i === selected
    const marker = active ? accent((left === 4 ? ' ' : '') + arrow) : ''
    const label = truncateToDisplayWidth('/' + plainCell(entry.name), nameWidth - (descWidth ? 2 : 0))
    let text = pad(marker, left)
      + color(pad(label, nameWidth), active ? colors.fg : colors.key, { bold: true })
    if (descWidth) {
      const description = plainCell(entry.description || entry.argsHint || '')
      const suffix = ascii ? '...' : '…'
      const summary = displayWidth(description) <= descWidth ? description
        : truncateToDisplayWidth(description, descWidth - displayWidth(suffix)).trimEnd() + suffix
      text += color(pad(summary, descWidth), active ? colors.fg : colors.text)
    }
    if (metaWidth) {
      const meta = truncateToDisplayWidth(plainCell(entry.shortcut ?? entry.group ?? PALETTE_FALLBACK_GROUP), metaWidth - 4)
      text += ' '.repeat(metaWidth - displayWidth(meta) - 2) + color(meta, active ? colors.key : colors.muted) + '  '
    }
    add(text, active ? colors.chip : undefined)
  }
  if (spacious) {
    lines.push('', '')
    const rule = ascii ? '-' : '─'
    add(color(rule.repeat(Math.floor(panel / displayWidth(rule))), colors.bar))
    lines.push('')
  }
  if (height >= 3) {
    const verb = layout.execute ? '执行' : '回填'
    const actions = [[ascii ? 'Up Down' : '↑ ↓', '选择'], ['Enter', verb], ['Esc', '关闭']] as const
    const hints = actions.map(([k, label]) => key(k) + muted('  ' + label))
    const full = hints.join('      ')
    const compact = hints.join('  ')
    add(displayWidth(full) <= panel ? full : displayWidth(compact) <= panel ? compact : muted(`Enter ${verb}  Esc`))
  }
  if (surface) {
    while (lines.length < height) lines.push('')
    return lines.map(line => paintBackground(pad(line, width), surface))
  }
  return lines.map(line => truncateToDisplayWidth(noColor ? stripVTControlCharacters(line) : line, width))
}

/** CommandPalette 构造选项（读取函数均动态现取）。 */
export interface CommandPaletteOptions {
  /** 命令列表读取函数（动态，插件扩展后新命令可见）。 */
  getCommands: () => readonly SlashCommand[]
  /** #39：userInvocable 技能条目读取函数（可选；缺省无技能条目）。 */
  getSkills?: () => readonly PaletteEntry[]
  /** 主题读取函数（动态，切主题后 overlay 立即生效）。 */
  getTheme: () => RivetTheme
  /** 工作区顶栏，与首页共用同一投影。 */
  getHeader?: (width: number) => string[]
}

/** Ctrl+P 面板控制器：open/toggle/type/move/commit，实现 OverlayRenderer 契约。 */
export class CommandPalette {
  private state: PaletteState = emptyPaletteState()
  private readonly getCommands: () => readonly SlashCommand[]
  private readonly getSkills: (() => readonly PaletteEntry[]) | undefined
  private readonly getTheme: () => RivetTheme
  private readonly getHeader: CommandPaletteOptions['getHeader']
  /** 确认模式：true = execute（Enter 直接执行 `/name`）；false = backfill（回填 `/name `）。 */
  private executeMode = false
  /** Enter commit 结果暂存（handleKey 路径；装配方 takeCommit 取走后清空）。 */
  private pendingCommit: { entry: PaletteEntry; text: string; execute: boolean } | null = null

  constructor(opts: CommandPaletteOptions) {
    this.getCommands = opts.getCommands
    this.getSkills = opts.getSkills
    this.getTheme = opts.getTheme
    this.getHeader = opts.getHeader
  }

  /**
   * 面板是否打开。
   * @returns 开合状态。
   */
  isOpen(): boolean {
    return this.state.open
  }

  /**
   * 打开面板（重置查询与选中）。
   * @param execute - true 为 execute 模式（Enter 直接执行 `/name`，Tab 命令菜单用）；
   *                  缺省 false 为 backfill 模式（Ctrl+P 命令面板，回填 `/name `）。
   */
  open(execute = false): void {
    this.executeMode = execute
    this.state = applyPaletteEvent(this.state, { type: 'open' })
  }

  /** 关闭面板（保留查询，下次 open 时重置）。 */
  close(): void {
    this.state = applyPaletteEvent(this.state, { type: 'close' })
  }

  /** 开合切换。 */
  toggle(): void {
    if (this.state.open) this.close()
    else this.open()
  }

  /**
   * 追加查询字符（选中归零）。
   * @param char - 输入字符。
   */
  type(char: string): void {
    this.state = applyPaletteEvent(this.state, { type: 'type', char })
  }

  /**
   * 移动选中项（在过滤后列表范围内夹紧）。
   * @param delta - 移动量（负上正下）。
   */
  move(delta: number): void {
    // 夹紧上限取过滤后可见条目数（count 由调用方算，状态机保持纯函数）。
    this.state = applyPaletteEvent(this.state, { type: 'move', delta, count: this.paletteVisible().length })
  }

  /** 当前查询串。 */
  get query(): string {
    return this.state.query
  }

  /** 过滤后可见条目（命令 + #39 技能条目；命令现取自 getCommands，技能现取自 getSkills）。 */
  get entries(): PaletteEntry[] {
    return this.paletteVisible()
  }

  /** 全部条目：命令（toPaletteEntries）+ 技能（可选数据源，缺省空）。 */
  private allEntries(): PaletteEntry[] {
    return [
      ...toPaletteEntries(this.getCommands()),
      ...(this.getSkills?.() ?? []),
    ]
  }

  /**
   * 过滤后可见条目。
   * @returns 过滤后条目。
   */
  paletteVisible(): PaletteEntry[] {
    return paletteVisibleEntries(this.state, this.allEntries(), this.getTheme().star)
  }

  /**
   * 提交选中项：返回条目 + 文本 + 确认模式；无选中返回 null。
   * execute 模式文本为 `/name`（无尾随空格，调用方直接执行）；backfill 模式
   * 为 `/name `（含尾随空格，调用方回填输入框续写参数）。
   * @returns 条目与文本/模式；选中越界（如无匹配）返回 null。
   */
  commit(): { entry: PaletteEntry; text: string; execute: boolean } | null {
    const visible = this.paletteVisible()
    const entry = visible[this.state.selected]
    if (entry === undefined) return null
    return this.executeMode
      ? { entry, text: `/${entry.name}`, execute: true }
      : { entry, text: paletteCommitText(entry), execute: false }
  }

  /**
   * 键位路由（scroll-pager 范式收敛；装配方只做 deactivate/rerender 与
   * takeCommit 分流）：Esc/Ctrl+C → close（不提交、不回填输入行——真机 A6
   * 修复语义）；Enter → commit 暂存 + close；↑/↓ 移动选中；其余可打印字符
   * 进查询。星鲸布局允许用 Backspace 逐字修改查询。
   * @param name - 按键名。
   * @param char - 可打印字符（控制键为 ''）。
   * @returns close = 请求关闭；handled = 已消费。
   */
  handleKey(name: string, char: string): OverlayKeyResult {
    if (name === 'escape' || name === 'ctrl_c') {
      this.close()
      return 'close'
    }
    if (name === 'return') {
      this.pendingCommit = this.commit()
      this.close()
      return 'close'
    }
    if (name === 'up' || name === 'down') {
      this.move(name === 'up' ? -1 : 1)
      return 'handled'
    }
    if (name === 'backspace' && this.getTheme().star) {
      this.state = applyPaletteEvent(this.state, { type: 'backspace' })
      return 'handled'
    }
    if (char !== '') {
      this.type(char)
      return 'handled'
    }
    return 'handled'
  }

  /**
   * 取走最近一次 Enter 的 commit 结果（无选中时为 null）；取后清空。
   * 装配方据此分流：execute 直接执行 `/name`；backfill 回填 `/name ` 输入框。
   * @returns commit 结果；无（Esc 关闭/无匹配）为 null。
   */
  takeCommit(): { entry: PaletteEntry; text: string; execute: boolean } | null {
    const committed = this.pendingCommit
    this.pendingCommit = null
    return committed
  }

  /**
   * OverlayRenderer 契约：render(width, height) → string[]。
   * @param width - 可用显示宽度。
   * @param height - 可用行数。
   * @returns 渲染行数组（含 ANSI）。
   */
  render(width: number, height: number): string[] {
    const theme = this.getTheme()
    const header = theme.star && height >= 14 ? this.getHeader?.(width) ?? [] : []
    return renderCommandPalette(this.state, this.allEntries(), width, height, theme, { execute: this.executeMode, header })
  }
}
