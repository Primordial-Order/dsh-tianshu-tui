/**
 * 顶部栏（format/top-bar.ts）— 纯渲染（C4 概念稿 A「航图」top bar）。
 *
 * 启动信息行：cwd + git 分支（可选）+ 模型（可选）。快捷键提示不在本行——
 * 概念稿 A 的 shortcuts 行由底部 footer（format/prompt-footer.ts）承担。
 * 段顺序（从前往后）：📁 cwd → 预设短名 → model → (branch)；超宽时从后往前丢段
 * （branch → model → 预设），最后只剩 cwd 仍超宽则截断加省略号。
 * 分支段 brandColor 强调；📁 图标 ascii 档降级为 `~`（legacy 终端宽度稳定）。
 * 宽度守恒：任何输入下每行显示宽度 ≤ width。
 */
import { color } from '../engine/ansi.js'
import { STAR_COLORS, type RivetTheme } from '../theme.js'
import { useAsciiBorders } from '../term-caps.js'
import { displayWidth, truncateToDisplayWidth } from '../width.js'

/** 欢迎页和命令面板共享三行顶栏。窄屏先收起版本、分支，再折叠目录。 */
export function formatStarTopBar(
  input: { width: number; cwd: string; version?: string; branch?: string },
  theme: RivetTheme,
): string[] {
  const gutter = input.width >= 30 ? '   ' : ''
  const width = Math.max(0, input.width - gutter.length * 2)
  const ascii = useAsciiBorders()
  const icon = color(ascii ? '*' : '✦', theme.warning, { bold: true })
  const name = color('dsh-tianshu-tui', theme.brandColor, { bold: true })
  const label = icon + '  ' + name
  const version = input.version ? '  ' + color('v' + input.version.replace(/^v/, ''), theme.muted) : ''
  const left = displayWidth(label + version) + 18 <= width ? label + version : truncateToDisplayWidth(label, width)
  const room = Math.max(0, width - displayWidth(left) - 2)
  const branch = input.branch ? '   ' + color((ascii ? '' : '⎇  ') + input.branch, theme.secondary, { bold: true }) : ''
  const git = displayWidth(branch) + 8 <= room ? branch : ''
  const pathWidth = room - displayWidth(git)
  const cwd = displayWidth(input.cwd) > pathWidth ? '…/' + input.cwd.split(/[/\\]/).pop() : input.cwd
  const right = color(truncateToDisplayWidth(cwd, pathWidth), theme.surface ? STAR_COLORS.text : theme.primary) + git
  const space = ' '.repeat(Math.max(0, width - displayWidth(left + right)))
  const rail = ascii ? '-' : '─'
  return [
    '',
    gutter + left + space + right,
    gutter + color(rail.repeat(Math.floor(width / displayWidth(rail))), theme.surface ? STAR_COLORS.bar : theme.dim),
  ]
}

/** formatTopBar 的渲染输入。 */
export interface FormatTopBarInput {
  width: number
  /** 当前工作目录（显示原文，不折叠）。 */
  cwd: string
  /** git 分支名（可检测时；缺省不渲染分支段）。 */
  branch?: string
  /** 未提交改动文件数（>0 时分支段追加 ●N；缺省不渲染）。 */
  dirty?: number
  /** 模型显示名（provider/model；缺省不渲染）。 */
  modelName?: string
  /** 当前 agent 预设短名（标准 / PTC / 极简 / 创造；缺省不渲染）。 */
  preset?: string
  /** legacy 终端：📁 降级为 `~`。 */
  ascii?: boolean
}

function truncateTo(text: string, columns: number): string {
  let out = ''
  for (const ch of text) {
    if (displayWidth(out + ch) > columns) break
    out += ch
  }
  return out
}

/**
 * 渲染顶部栏单行：段顺序 cwd → model → branch(●N)，超宽丢尾段。
 * @param input - 宽度、cwd、可选分支/未提交数/模型/ascii。
 * @param theme - 当前主题（cwd secondary、分支 brandColor、●N warning）。
 * @returns 单行 ANSI；任何宽度下 ≤ width。
 */
export function formatTopBar(input: FormatTopBarInput, theme: RivetTheme): string[] {
  const { width, cwd, branch, dirty, modelName, preset, ascii } = input
  const isAscii = ascii === true
  const icon = isAscii ? '~' : '📁'
  const base = `${icon} ${cwd}`
  const tail: Array<{ text: string; fg: string }> = []
  if (preset !== undefined && preset !== '') tail.push({ text: preset, fg: theme.muted })
  if (modelName !== undefined && modelName !== '') tail.push({ text: modelName, fg: theme.primary })
  // 分支 + 未提交数同段（(⎇ branch ●N) / ascii (branch ●N)）；无分支时不渲染 dirty。
  if (branch !== undefined && branch !== '') {
    const prefix = isAscii ? '' : '⎇ '
    const hasDirty = dirty !== undefined && dirty > 0
    tail.push({
      text: hasDirty ? `(${prefix}${branch} ●${dirty})` : `(${prefix}${branch})`,
      fg: hasDirty ? theme.warning : theme.brandColor,
    })
  }
  // 从后往前丢段直到放得下（base 恒保留）。
  let segs = tail
  for (;;) {
    const text = [base, ...segs.map(s => s.text)].join(' · ')
    if (displayWidth(text) <= width) {
      const parts = [color(base, theme.secondary), ...segs.map(s => color(s.text, s.fg))]
      return [parts.join(' · ')]
    }
    if (segs.length === 0) break
    segs = segs.slice(0, -1)
  }
  // 只剩 base 仍超宽：截断 + 省略号（省略号占 1 列，base 截到剩余预算）。
  const ellipsis = '…'
  const budget = Math.max(1, width - displayWidth(ellipsis))
  return [color(`${truncateTo(base, budget)}${ellipsis}`, theme.secondary)]
}
