/** 输入、光标和状态栏一起组装，供 live 区统一测量和裁剪。 */
import { color } from '../engine/ansi.js'
import { inputViewportMaxLines, type InputLine } from '../engine/input-line.js'
import type { LiveRegionLine } from '../engine/live-engine.js'
import { formatInputFrame, inputInset } from '../format/input-frame.js'
import { formatFooterInfo, type FormatFooterInfoInput, type FooterRightSegment } from '../format/prompt-footer.js'
import { glanceStatusSegments } from '../format/glance-bar.js'
import type { RivetTheme } from '../theme.js'

interface PromptInput extends FormatFooterInfoInput {
  input: InputLine
  rows: number
  blocked: boolean
  running: boolean
  apiReady: boolean
  gitDirty: number
}

export function renderPrompt(state: PromptInput, theme: RivetTheme): LiveRegionLine[] {
  const { input, width, rows, running, blocked, feedback, apiReady, metrics, gitDirty } = state
  const lines: LiveRegionLine[] = []
  // 阻塞时保留草稿，进入「拒绝并说明」或问题反馈后才重现输入轨。
  if (!theme.star || !blocked || feedback) {
    if (!theme.star || feedback) lines.push({ text: '' })
    const view = input.displayLinesWithCaret({
      maxWidth: width - 2 * inputInset(width, theme),
      maxLines: inputViewportMaxLines(rows),
    })
    const modeColor = state.planPending || state.planActive ? theme.warning : state.alwaysApprove ? theme.error : theme.secondary
    const promptColor = running ? theme.dim : modeColor
    const empty = !input.value && !input.images.length && !blocked && !state.inspectOpen
    const frame = formatInputFrame({
      columns: width, caretLine: view.caret.line, caretCol: view.caret.col,
      lines: theme.star ? view.lines : view.lines.map(line =>
        line.startsWith('❯ ') ? color('❯', promptColor) + line.slice(1) : line),
      planActive: state.planActive, planPending: state.planPending, alwaysApprove: state.alwaysApprove,
      ...(empty ? { placeholder: running ? 'queue' : 'send' } : {}),
    }, theme)
    for (const [i, text] of frame.lines.entries()) {
      lines.push(i === frame.caretLine ? { text, caretCol: frame.caretCol } : { text })
    }
  }

  const rightSegments: (string | FooterRightSegment)[] = []
  if (!theme.star) {
    if (metrics) rightSegments.push(...glanceStatusSegments(metrics))
    if (metrics || gitDirty) rightSegments.push({ text: `API ${apiReady ? '✓' : '✗'}`, priority: 100 })
    if (gitDirty) rightSegments.push({ text: `●${gitDirty}`, priority: 200 })
  }
  const footer = formatFooterInfo({ ...state, rightSegments }, theme)
  if (theme.star && !blocked && footer.length === 1 && rows >= 16) lines.push({ text: '' })
  for (const text of footer) lines.push({ text })
  if (theme.star && rows >= 16) lines.push({ text: '' })
  return lines
}
