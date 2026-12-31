/**
 * star 模式欢迎英雄区（format/welcome.ts formatStarWelcomeHero）— 契约测试。
 *
 * - 降级与兼容：窄屏/矮屏/无色/画已降级 → 纯文字；full 档使用小鲸
 * - 布局：左抱星鲸鱼 + 右 TIANSHU / 天枢 / DeepSeek Harness 与快捷键
 * - 宽度守恒：任何出画宽度下每行显示宽度 ≤ width
 */

import chalk from 'chalk'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isColorSuppressed, setColorSuppressed } from '../src/engine/ansi.js'
import { getTheme, type RivetTheme } from '../src/theme.js'
import { displayWidth } from '../src/width.js'
import {
  STAR_HERO_MIN_COLS,
  STAR_HERO_MIN_ROWS,
  STAR_TITLE_MAX_COLS,
  STAR_TITLE_MIN_COLS,
  formatStarWelcomeHero,
  type WelcomeEnvCheck,
} from '../src/format/welcome.js'
import { formatStarWhaleLogo } from '../src/format/whale-star.js'
import { STAR_TITLE_ART } from '../src/format/welcome-title-frames.js'

// 颜色断言须与运行环境无关：显式解除 NO_COLOR 压制并固定 truecolor 档，用后复原。
const savedSuppressed = isColorSuppressed()
const savedLevel = chalk.level
beforeEach(() => {
  vi.stubEnv('RIVET_AMBIGUOUS_WIDTH', 'narrow')
  setColorSuppressed(false)
  chalk.level = 3
})
afterEach(() => vi.unstubAllEnvs())
afterAll(() => {
  setColorSuppressed(savedSuppressed)
  chalk.level = savedLevel
})

function fakeTheme(): RivetTheme {
  return {
    primary: '#111111', secondary: '#222222', success: '#333333',
    warning: '#444444', error: '#555555', dim: '#666666', muted: '#777777',
    pulseQuiet: '#888888', pulseActive: '#999999', pulseAlert: '#aaaaaa',
    userColor: '#bbbbbb', assistantColor: '#cccccc', systemColor: '#dddddd',
    brandColor: '#eeeeee', toolColor: () => '#000000', contextColor: () => '#000000',
  }
}

function plain(lines: readonly string[]): string[] {
  return lines.map(l => l.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, ''))
}

const env: WelcomeEnvCheck = { hasApiKey: true, isGitRepo: true, themeName: 'graphite', cols: 100 }

function input(over: Partial<Parameters<typeof formatStarWelcomeHero>[0]> = {}) {
  const { width = 116, rows = 30, colorLevel = 3 } = over
  return {
    width, rows, whale: formatStarWhaleLogo({ width, rows, colorLevel }),
    env, tips: [], colorLevel, useStarPalette: true, ...over,
  }
}

describe('formatStarWelcomeHero（降级矩阵）', () => {
  it.each([
    { width: STAR_HERO_MIN_COLS - 1 }, { rows: STAR_HERO_MIN_ROWS - 1 }, { colorLevel: 0 }, { whale: [] },
  ])('不可出画时保留品牌及快捷键，使用纯文字 %j', (over) => {
    const text = formatStarWelcomeHero(input(over), fakeTheme()).join('\n')
    expect(text).toContain('TIANSHU  天枢 / DeepSeek Harness')
    expect(text).toContain('Ctrl+N')
    expect(text).not.toMatch(/[\x1b▀▄█]/)
  })

  it('NO_COLOR 优先于显式色深，不发背景或样式控制码', () => {
    const args = input()
    setColorSuppressed(true)
    const text = formatStarWelcomeHero(args, fakeTheme()).join('\n')
    expect(text).toContain('TIANSHU')
    expect(text).not.toMatch(/[\x1b▀▄█]/)
  })

  it('legacy conhost（full 宽度档）→ 完整 mini 标题 + 隔点像素，宽度守恒', () => {
    vi.stubEnv('RIVET_AMBIGUOUS_WIDTH', 'full')
    const lines = formatStarWelcomeHero(input({ width: 80, rows: 24 }), fakeTheme())
    const text = plain(lines)
    expect(lines.length).toBeGreaterThan(0)
    expect(text.some(line => /[▀▄█]/.test(line))).toBe(true)
    for (const artLine of [...STAR_TITLE_ART.mini.title, ...STAR_TITLE_ART.mini.subtitle]) {
      expect(text.some(line => line.includes(artLine))).toBe(true)
    }
    for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(80)
  })

  it('16 色环境保留小鲸和命名色，不生成扩展色序列', () => {
    const text = formatStarWelcomeHero(input({ width: 80, rows: 24, colorLevel: 1 }), getTheme(1)).join('\n')
    expect(text).toMatch(/[▀▄█]/)
    expect(text).toContain('Ctrl+P')
    expect(text).not.toMatch(/\x1b\[(38|48);/)
  })
})

describe('formatStarWelcomeHero（布局与内容）', () => {
  it('116×30 双列构图按 3 行顶栏和 6 行输入区预留，保留标题、方点和星芒', () => {
    const lines = formatStarWelcomeHero(input({ version: '1.0.0-rc.12' }), fakeTheme())
    const text = plain(lines)
    expect(lines).toHaveLength(21)
    STAR_TITLE_ART.standard.title.forEach((line, i) => {
      expect(text[3 + i]!.slice(56, 105)).toBe(line)
    })
    expect(text[7]![106]).toBe('▄')
    expect(text[3]![35]).toBe('✧')
    expect(text[5]![9]).toBe('✦')
    expect(text[10]!.slice(52)).toBe('─────────────   天枢   /   DeepSeek Harness    ─────────────')
    expect(text[14]!.slice(56)).toMatch(/^ Ctrl\+N   新会话 +Ctrl\+S   恢复会话$/)
    expect(text[16]!.slice(56)).toMatch(/^ Ctrl\+P   命令面板 +Ctrl\+\.   快捷键$/)
    expect(text.join('\n')).not.toMatch(/Tips|API Key|1\.0\.0-rc\.12/)
    expect(lines[7]).toContain('\x1b[38;2;202;156;255m▄')
    expect(lines[14]).toContain('\x1b[48;2;57;52;94m')
    expect(lines[14]).toContain('Ctrl+N \x1b[0m  ')
  })

  it('80×24 缩略鲸、文字标题、单列快捷键间距与宽度', () => {
    const text = plain(formatStarWelcomeHero(input({ width: 80, rows: 24 }), fakeTheme()))
    expect(text).toHaveLength(15)
    expect(text[2]!.slice(38)).toBe('TIANSHU ▄    天枢  /  DeepSeek Harness')
    expect(text[3]![7]).toBe('✦')
    expect(text[4]!.slice(38)).toBe('─'.repeat(37))
    expect(text[6]!.slice(38)).toBe(' Ctrl+N   新建会话')
    expect(text[8]!.slice(38)).toBe(' Ctrl+S   恢复最近会话')
    expect(text[10]!.slice(38)).toBe(' Ctrl+P   打开命令面板')
    expect(text[12]!.slice(38)).toBe(' Ctrl+.   查看快捷键')
    expect(text.filter(line => /[▀▄█]/.test(line.slice(0, 34)))).toHaveLength(12)
  })

  it('像素主标与文字副标题宽度均与生成物一致', () => {
    expect(STAR_TITLE_MAX_COLS).toBe(49)
    expect(STAR_TITLE_MIN_COLS).toBe(16)
    for (const variant of Object.values(STAR_TITLE_ART)) {
      expect(Math.max(...[...variant.title, ...variant.subtitle].map(line => displayWidth(line)))).toBe(variant.width)
    }
  })

  it.each([[116, 30], [80, 24], [60, 24]])('缺 key 时保留配置入口 %i×%i', (width, rows) => {
    const lines = formatStarWelcomeHero(input({ width, rows, env: { ...env, hasApiKey: false } }), fakeTheme())
    const text = plain(lines).join('\n')
    expect(text).toContain('DEEPSEEK_API_KEY')
    expect(text).toContain('/key')
  })

  it.each(['narrow', 'wide', 'full'])('全尺寸换档与宽高预算 %s', (mode) => {
    vi.stubEnv('RIVET_AMBIGUOUS_WIDTH', mode)
    for (const width of [1, 16, 32, 79, 80, 81, 100, 113, 114, 116, 140]) {
      for (const rows of [12, 23, 24, 27, 28, 30, 40]) {
        const lines = formatStarWelcomeHero(input({ width, rows }), fakeTheme())
        expect(lines).toHaveLength(rows - 9)
        for (const line of lines) expect(displayWidth(line)).toBeLessThanOrEqual(width)
      }
    }
  })

  it('显式主题沿用用户品牌色和强调色，不强制键帽底色', () => {
    const joined = formatStarWelcomeHero(input({ useStarPalette: false }), fakeTheme()).join('\n')
    expect(joined).toContain('238;238;238')
    expect(joined).toContain('34;34;34')
    expect(joined).not.toContain('48;2;57;52;94')
    expect(joined).not.toContain('48;2;25;25;47')
  })

  it('width ≤ 0 → 空数组', () => {
    expect(formatStarWelcomeHero(input({ width: 0 }), fakeTheme())).toEqual([])
  })
})
