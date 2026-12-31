/**
 * 欢迎页 star 模式抱星鲸鱼像素画（format/whale-star.ts）— 纯渲染。
 *
 * 品牌画：紫罗兰鲸鱼托举光晕金星（8-22 品牌原图，字幕带已切除）。像素资产
 * 为生成物（whale-star-frames.ts，scripts/generate-welcome-star.mjs 产出），
 * 44×34 索引像素经 format/pixel-grid.ts 半块渲染（1×2 像素一格 → 44×17
 * 文本格）。渐变图用实色双拼而非盲文点阵：渐变区盲文格全混色，亮点归前景
 * 点/暗点归背景即成麻点（omts 渲染默认 half 档同理）。背景透明，暗色主题
 * 还原参考图观感，亮色主题仍可读。固定品牌色（不随主题变），同 whale.ts 先例。
 */
import chalk from 'chalk'
import { hexToRgb, isColorSuppressed, rgbToAnsi16Name } from '../engine/ansi.js'
import { ambiguousWidthMode } from '../width.js'
import { blitPixelGrid } from './pixel-grid.js'
import {
  STAR_WHALE_FRAME_PALETTE,
  STAR_WHALE_FRAME_ROWS,
  STAR_WHALE_PIXEL_COLS,
  STAR_WHALE_PIXEL_ROWS,
} from './whale-star-frames.js'

/** 像素画宽度（文本列数 = 像素列）。 */
export const STAR_WHALE_COLS = STAR_WHALE_PIXEL_COLS
/** 像素画高度（文本行数 = 像素行 / 2）。 */
export const STAR_WHALE_ROWS = STAR_WHALE_PIXEL_ROWS / 2

/** 出画最小终端列数（含两侧呼吸空间）。 */
export const STAR_WHALE_MIN_COLS = 56
/** 24 行终端为小鲸预留 12 行，另留顶栏、输入和状态区。 */
export const STAR_WHALE_MIN_ROWS = 24
export const STAR_SMALL_WHALE_COLS = 30
export const STAR_SMALL_WHALE_ROWS = Math.round(STAR_WHALE_ROWS * STAR_SMALL_WHALE_COLS / STAR_WHALE_COLS)

/** 像素中心最近邻采样，保留原图调色板。补回缩略时被跳过的眼睛高光。 */
const SMALL_WHALE = Array.from({ length: STAR_SMALL_WHALE_ROWS * 2 }, (_, y) => {
  const row = STAR_WHALE_FRAME_ROWS[Math.floor((y + 0.5) * STAR_WHALE_ROWS / STAR_SMALL_WHALE_ROWS)]!
  return Array.from({ length: STAR_SMALL_WHALE_COLS }, (_, x) => {
    if (y === 13 && x === 14) return '3'
    return row[Math.floor((x + 0.5) * STAR_WHALE_COLS / STAR_SMALL_WHALE_COLS)]
  }).join('')
})

/** 44 列鲸鱼与像素标题同档；双宽块字符环境保留小鲸，标题改用文字。 */
export function useSmallStarWhale(width: number, rows: number): boolean {
  return width < 114 || rows < 28 || ambiguousWidthMode() === 'full'
}

/** 图例字符（hex 位）→ 品牌 hex：索引 0 透明，1–F 取生成物调色板（level ≥2 轨）。 */
const PALETTE_HEX: Readonly<Record<string, string>> = Object.fromEntries(
  STAR_WHALE_FRAME_PALETTE.flatMap((hex, i) => (i === 0 || hex === null ? [] : [[i.toString(16), hex]])),
)

/** level 1 轨：同索引取现场最近邻 ANSI16 命名色（调色板变更免维护近似表）。 */
const PALETTE_ANSI16: Readonly<Record<string, string>> = Object.fromEntries(
  STAR_WHALE_FRAME_PALETTE.flatMap((hex, i) => {
    if (i === 0 || hex === null) return []
    const rgb = hexToRgb(hex)
    /* v8 ignore next -- 生成物调色板恒为合法 hex；noUncheckedIndexedAccess 收窄防御 */
    return rgb === null ? [] : [[i.toString(16), rgbToAnsi16Name(rgb[0], rgb[1], rgb[2])]]
  }),
)

/** formatStarWhaleLogo 的渲染输入（同 formatWhaleLogo）。 */
export interface FormatStarWhaleLogoInput {
  /** 终端列数。 */
  width: number
  /** 终端行数（整块可容纳性门禁）。 */
  rows: number
  /** 颜色能力等级（缺省 chalk.level）；≥2 走品牌 hex 轨，1 走命名 16 色近似轨，0 不出画。 */
  colorLevel?: number
}

/**
 * 抱星鲸鱼像素画：返回在 width 内水平居中的 ANSI 行数组（大鲸 17 行，小鲸 12 行）。
 * 窄屏、矮屏或无色终端返回空数组；双列块字符终端横向成对采样，
 * 以较低横向分辨率保留构图和显示宽度。
 * @param input - 终端尺寸与颜色能力等级。
 * @returns 居中 ANSI 行数组；降级时空数组。
 */
export function formatStarWhaleLogo(input: FormatStarWhaleLogoInput): string[] {
  const level = input.colorLevel ?? chalk.level
  if (level < 1 || isColorSuppressed()) return []
  if (input.width < STAR_WHALE_MIN_COLS || input.rows < STAR_WHALE_MIN_ROWS) return []

  const full = ambiguousWidthMode() === 'full'
  const small = useSmallStarWhale(input.width, input.rows)
  const cols = small ? STAR_SMALL_WHALE_COLS : STAR_WHALE_COLS
  const indent = Math.max(0, Math.floor((input.width - cols) / 2))
  return blitPixelGrid({
    grid: small ? SMALL_WHALE : STAR_WHALE_FRAME_ROWS,
    cols,
    palette: level >= 2 ? PALETTE_HEX : PALETTE_ANSI16,
    indent,
    xScale: full ? 2 : 1,
  })
}
