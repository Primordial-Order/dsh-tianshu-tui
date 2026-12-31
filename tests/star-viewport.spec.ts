import { stripVTControlCharacters as plain } from 'node:util'
import chalk from 'chalk'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ANSI, bg, isColorSuppressed, paintSurface, setColorSuppressed } from '../src/engine/ansi.js'
import { InputLine } from '../src/engine/input-line.js'
import { formatFooterInfo } from '../src/format/prompt-footer.js'
import { formatStarTopBar } from '../src/format/top-bar.js'
import { STAR_TITLE_ART } from '../src/format/welcome-title-frames.js'
import { getActiveThemeName, getUiTheme, setTheme, STAR_COLORS } from '../src/theme.js'
import { renderPrompt } from '../src/ui/prompt.js'
import { StarViewport } from '../src/ui/star-viewport.js'
import { displayWidth, resetWidthModeCache } from '../src/width.js'

const original = { theme: getActiveThemeName(), suppressed: isColorSuppressed(), level: chalk.level }
beforeEach(() => {
  vi.stubEnv('RIVET_AMBIGUOUS_WIDTH', 'narrow')
  resetWidthModeCache()
  setColorSuppressed(false)
  chalk.level = 3
  setTheme('graphite')
})
afterEach(() => {
  vi.unstubAllEnvs()
  resetWidthModeCache()
  setColorSuppressed(original.suppressed)
  chalk.level = original.level
  setTheme(original.theme)
})

describe('天枢视口', () => {
  it('仅在自动暗色及足够色深时接管背景，显式主题和无色终端维持原色', () => {
    expect(getUiTheme(true, true, 3).surface).toBe(STAR_COLORS.bg)
    expect(getUiTheme(true, true, 2).surface).toBe(STAR_COLORS.bg)
    expect(getUiTheme(true, true, 1).surface).toBeUndefined()
    expect(getUiTheme(false, true, 3).star).toBeUndefined()
    expect(getUiTheme(true, false, 3).surface).toBeUndefined()
    setColorSuppressed(true)
    expect(getUiTheme(true, true, 3).surface).toBeUndefined()
    expect(paintSurface('a\n', STAR_COLORS.bg)).toBe('a\n')
    setColorSuppressed(false)
    setTheme('paper')
    expect(getUiTheme(true, true, 3).surface).toBeUndefined()
  })

  it('空白行也铺底，恢复局部色块后不把背景带入下一次输出', () => {
    const text = paintSurface('a' + bg(STAR_COLORS.chip) + 'b' + ANSI.RESET + 'c\n\n', STAR_COLORS.bg)
    expect(plain(text)).toBe('abc\n\n')
    expect(text).toContain(ANSI.RESET + bg(STAR_COLORS.bg) + 'c')
    expect(text.split(ANSI.ERASE_LINE_END)).toHaveLength(3)
    expect(text.endsWith(ANSI.RESET + '\n')).toBe(true)
  })

  it('缩放会重新选鲸鱼和字形，首条消息只保留一次顶栏，短会话输入轨贴底', () => {
    const theme = getUiTheme(true, true)
    const header = (width: number) => formatStarTopBar({ width, cwd: '~/测试', branch: 'main' }, theme)
    const viewport = new StarViewport(header, () => 1)
    const frame = (cols: number, rows: number) => {
      const prompt = renderPrompt({
        input: new InputLine(), width: cols - 6, rows, blocked: false, running: false, apiReady: true, gitDirty: 0,
      }, theme)
      return viewport.frame(prompt, 0, cols, rows, { cols, themeName: 'graphite', hasApiKey: true, isGitRepo: true }, theme)
    }
    const wide = frame(116, 30)
    expect(wide).toHaveLength(30)
    expect(plain(wide.map(l => l.text).join('\n'))).toContain(STAR_TITLE_ART.standard.title[0])
    const narrow = frame(80, 24)
    expect(narrow).toHaveLength(24)
    expect(plain(narrow.map(l => l.text).join('\n'))).toContain('TIANSHU')
    const first = plain(viewport.commit('hi\n', 80, 24))
    expect(first).toContain('dsh-tianshu-tui')
    expect(first).not.toContain('Ctrl+P')
    expect(viewport.commit('下一条\n', 80, 24)).toBe('下一条\n')
    const chat = frame(80, 24)
    expect(chat).toHaveLength(18)
    expect(chat.at(-5)?.caretCol).toBe(3)
    expect(plain(chat.map(l => l.text).join('\n'))).not.toContain('TIANSHU')
  })

  it.each(['narrow', 'full'])('中文目录、长分支、多行草稿、模式和状态栏不超宽（%s）', mode => {
    vi.stubEnv('RIVET_AMBIGUOUS_WIDTH', mode)
    resetWidthModeCache()
    const theme = getUiTheme(true, true)
    const input = new InputLine()
    input.setValue('中文输入和一个长文件名'.repeat(9))
    for (const width of [8, 14, 24, 32, 60, 74, 110]) {
      const head = formatStarTopBar({ width, cwd: '~/开发/终端测试/天枢', branch: 'feat/' + '分支'.repeat(40) }, theme)
      const prompt = renderPrompt({
        width, rows: 24, input, planPending: true, apiReady: false, blocked: false, running: true, gitDirty: 12,
        metrics: { modelName: 'deepseek-v4-pro', contextRatio: 0.89, cacheHitRate: 0.25, elapsedMs: 1500 },
      }, theme)
      expect(prompt.filter(l => l.caretCol !== undefined)).toHaveLength(1)
      for (const text of [...head, ...prompt.map(l => l.text)]) expect(displayWidth(text)).toBeLessThanOrEqual(width)
    }
  })

  it('运行时显示排队和转向，尊重用户设置的指标可见性与 footer 档位', () => {
    const theme = getUiTheme(true, true)
    const input = {
      width: 110, rows: 30, input: new InputLine(), running: true, blocked: false, apiReady: true, gitDirty: 0,
      metrics: { modelName: 'deepseek-v4-pro', contextRatio: 0.18, cacheHitRate: 0.9 },
    }
    const text = plain(renderPrompt(input, theme).map(l => l.text).join('\n'))
    for (const label of ['Enter 排队', 'Ctrl+T 转向', '上下文  18%', '缓存 90%']) expect(text).toContain(label)
    expect(formatFooterInfo({ ...input, level: 'off' }, theme)).toEqual([])
    const compact = formatFooterInfo({
      ...input, level: 'compact', metrics: { ...input.metrics, hideSegments: ['context'] },
    }, theme)
    expect(compact).toHaveLength(1)
    expect(plain(compact.join(''))).not.toMatch(/缓存|上下文/)
  })
})
