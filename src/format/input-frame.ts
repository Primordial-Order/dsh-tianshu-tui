/**
 * 输入轨（format/input-frame.ts）— 纯渲染。
 *
 * 上下两条圆角横线（╭─╮ / ╰─╯），输入行本身不包左右 `│`（保障多行框选复制纯净）。
 * 轨线色随当前主题与模式联动：normal 用主题 dim 轨线；plan 用 warning 并嵌 `◈ plan`；
 * always-approve 用 error 并嵌 `⚡ auto`。columns < 4 时不加轨，原样返回输入行。
 */
import { bg, color, paintBackground } from '../engine/ansi.js'
import { boxCharsFor } from '../box-chars.js'
import { resolveChromeColors } from './chrome-colors.js'
import { STAR_COLORS, type RivetTheme } from '../theme.js'
import { displayWidth, truncateToDisplayWidth } from '../width.js'

/** 顶轨嵌入模式胶囊的最小列宽。 */
const MODE_PILL_MIN_COLS = 16

/** formatInputFrame 的渲染输入。 */
export interface FormatInputFrameInput {
  /** 终端列数（轨线外宽 = columns）。 */
  columns: number
  /** 输入行文本（含 ❯ 前缀/█ 光标/ANSI）。 */
  lines: readonly string[]
  /** 光标行在 lines 中的下标（硬件光标驻停行）。 */
  caretLine: number
  /** 光标列（█ 左侧 cell 数，含 ❯ 前缀；本函数不修正——无左边线）。 */
  caretCol: number
  /** 框线字符集名（thin/thick/dots/kimi/ascii；缺省 thin）。 */
  separator?: string
  /** plan 模式已生效（渲染 plan 色与顶轨胶囊）。 */
  planActive?: boolean
  /** plan 切换待请求边界落地（plan 色，优先于 planActive）。 */
  planPending?: boolean
  /** always-approve 生效（渲染 auto 色与顶轨胶囊）。 */
  alwaysApprove?: boolean
  /** 强制 ASCII 模式徽标降级。 */
  ascii?: boolean
  /** 只在空草稿且允许发送时提供，补全和用户文字不被覆盖。 */
  placeholder?: 'send' | 'queue'
}

/** formatInputFrame 的渲染结果（轨线 + 输入行 + 修正后的硬件光标行）。 */
export interface FormatInputFrameOutput {
  lines: string[]
  caretLine: number
  caretCol: number
}

function buildRail(prefix: string, rightCorner: string, hChar: string, columns: number): string {
  const hW = Math.max(1, displayWidth(hChar))
  const avail = Math.max(0, columns - displayWidth(prefix) - displayWidth(rightCorner))
  const count = Math.floor(avail / hW)
  const pad = ' '.repeat(avail - count * hW)
  return truncateToDisplayWidth(`${prefix}${hChar.repeat(count)}${pad}${rightCorner}`, columns)
}

export function inputInset(columns: number, theme: RivetTheme): number {
  return theme.star && columns >= 10 ? 1 : 0
}

function starInputRow(line: string, input: FormatInputFrameInput, theme: RivetTheme): string {
  const { columns, placeholder } = input
  const inset = inputInset(columns, theme)
  const tone = input.planPending || input.planActive ? theme.warning : input.alwaysApprove ? theme.error : theme.secondary
  const prefix = color('❯ ', tone, { bold: true })
  let row = ' '.repeat(inset) + (line.startsWith('❯ ') ? prefix + line.slice(2) : line)
  if (placeholder && line.startsWith('❯ ')) {
    const cursor = line === '❯ █' && theme.surface ? bg(tone) + ' ' + bg(STAR_COLORS.input) : color(line.slice(2), tone)
    row = ' '.repeat(inset) + prefix + cursor
    const muted = (s: string) => color(s, theme.muted)
    const key = (s: string) => color(s, theme.surface ? STAR_COLORS.key : theme.secondary, { bold: true })
    const queued = placeholder === 'queue'
    const hint = queued ? muted(' 输入下一条消息') :
      muted(' 描述任务，') + key('@') + muted(' 引用文件，') + key('/') + muted(' 查看命令')
    const short = muted(queued ? ' 输入消息' : ' 描述任务')
    const room = columns - displayWidth(row) - inset
    if (displayWidth(hint) <= room) row += hint
    else if (displayWidth(short) <= room) row += short
    const send = muted(queued ? 'Enter 排队' : 'Enter 发送')
    const gap = columns - displayWidth(row + send) - 2
    if (gap >= 3) row += ' '.repeat(gap) + send
  }
  row = truncateToDisplayWidth(row, columns)
  if (!theme.surface) return row
  return paintBackground(row + ' '.repeat(columns - displayWidth(row)), STAR_COLORS.input)
}

/**
 * 渲染输入轨：顶轨（非默认模式嵌胶囊）+ 输入行（无左右竖线）+ 底轨。
 */
export function formatInputFrame(input: FormatInputFrameInput, theme: RivetTheme): FormatInputFrameOutput {
  const { columns } = input
  if (columns < 4) {
    return { lines: [...input.lines], caretLine: input.caretLine, caretCol: input.caretCol }
  }
  const box = boxCharsFor(input.separator ?? 'thin')
  const chars = theme.star ? { ...box, tl: '', tr: '', bl: '', br: '' } : box
  const isAscii = input.ascii === true || input.separator === 'ascii' || box.tl === '+'
  const chrome = resolveChromeColors(theme)
  const borderColor = input.planPending === true || input.planActive === true
    ? theme.warning
    : input.alwaysApprove === true ? theme.error : theme.surface ? '#8469C4' : chrome.promptBorder

  const pill = input.planPending === true
    ? (isAscii ? '* plan...' : '◈ plan…')
    : input.planActive === true
      ? (isAscii ? '* plan' : '◈ plan')
      : input.alwaysApprove === true
        ? (isAscii ? '! auto' : '⚡ auto')
        : ''

  let topPlain = buildRail(chars.tl, chars.tr, chars.h, columns)
  if (pill !== '' && columns >= MODE_PILL_MIN_COLS) {
    const pillPrefix = `${chars.tl}${chars.h} ${pill} `
    if (displayWidth(pillPrefix) + displayWidth(chars.tr) <= columns) {
      topPlain = buildRail(pillPrefix, chars.tr, chars.h, columns)
    }
  }
  const bottomPlain = buildRail(chars.bl, chars.br, chars.h, columns)
  const top = color(topPlain, borderColor)
  const bottom = color(bottomPlain, borderColor)
  const content = input.lines.map(line => theme.star ? starInputRow(line, input, theme) : truncateToDisplayWidth(line, columns))
  return {
    lines: [top, ...content, bottom],
    caretLine: input.caretLine + 1,
    caretCol: input.caretCol + inputInset(columns, theme),
  }
}
