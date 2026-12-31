/** 首屏是可收起的 live 内容。首条真实消息到来时，只有顶栏随它进入滚动区。
 * 已提交的对话始终由终端负责滚动，不清屏也不重放；短对话用空行把输入轨推到底。 */
import { paintSurface } from '../engine/ansi.js'
import type { LiveRegionLine } from '../engine/live-engine.js'
import { formatStarWelcomeHero, type WelcomeEnvCheck } from '../format/welcome.js'
import { formatStarWhaleLogo } from '../format/whale-star.js'
import type { RivetTheme } from '../theme.js'

export class StarViewport {
  private committed = 0
  private cached?: { key: string; theme: RivetTheme; lines: LiveRegionLine[] }
  private showWelcome = true

  constructor(
    private readonly header: (width: number) => string[],
    private readonly measure: (line: string) => number,
  ) {}

  reset(): void {
    this.committed = 0
    this.showWelcome = false
    this.cached = undefined
  }

  /** 只计算当前可见屏所需的行数。输出在首条前加顶栏，不污染 pager 原文。 */
  commit(text: string, width: number, rows: number): string {
    this.cached = undefined
    const first = this.committed === 0
    if (first && rows >= 12) text = this.header(width).join('\n') + '\n\n' + text
    if (this.committed < rows) {
      for (const line of text.slice(0, -1).split('\n')) this.committed += this.measure(line)
    }
    return text
  }

  frame(
    lines: LiveRegionLine[], chromeStart: number, width: number, rows: number,
    env: WelcomeEnvCheck, theme: RivetTheme,
  ): LiveRegionLine[] {
    const out = theme.surface ? lines.map(line => ({ ...line, text: paintSurface(line.text, theme.surface) })) : lines
    if (rows < 12 || this.committed >= rows) return out
    const available = rows - this.committed - lines.reduce((n, line) => n + this.measure(line.text), 0)
    if (available <= 0) return out
    if (!this.committed && this.showWelcome && available >= 3) {
      const key = [width, available, env.hasApiKey, env.themeName].join('/')
      if (this.cached?.key !== key || this.cached.theme !== theme) {
        const size = { width, rows: available + 6 }
        const hero = formatStarWelcomeHero({
          ...size, whale: formatStarWhaleLogo(size), useStarPalette: !!theme.surface, env, tips: [],
        }, theme)
        const intro = [...this.header(width), ...hero]
        this.cached = { key, theme, lines: intro.map(text => ({ text: paintSurface(text, theme.surface) })) }
      }
      return [...this.cached.lines, ...out]
    }
    const blank = paintSurface('', theme.surface)
    const pad = Array.from({ length: available }, () => ({ text: blank }))
    return [...out.slice(0, chromeStart), ...pad, ...out.slice(chromeStart)]
  }
}
