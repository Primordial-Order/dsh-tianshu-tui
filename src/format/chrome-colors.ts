/**
 * 输入轨 / footer 语义配色解析（format/chrome-colors.ts）。
 *
 * 从激活主题派生输入框轨线与底栏状态/提示色，使 16 套明暗主题（含 ziwei、
 * cyberpunk、tianshu 与亮底 paper / light-ansi）及 16 色降级轨全程联动。
 * 保留旧常量导出以兼容外部引用。
 */
import type { RivetTheme } from '../theme.js'

/** 输入轨线历史默认色（graphite 雾蓝兼容常量）。 */
export const CHROME_PROMPT_BORDER = '#55606F'

/** footer 模式字与右侧状态历史默认色。 */
export const CHROME_INACTIVE_SHIMMER = '#AAB2C2'

/** footer 快捷键提示历史默认色。 */
export const CHROME_SUBTLE = '#5E6673'

/** 主题联动后的输入区 chrome 语义色。 */
export interface ChromeColors {
  readonly promptBorder: string
  readonly footerMode: string
  readonly footerHint: string
}

/** 从当前主题解析输入轨与 footer 语义色。 */
export function resolveChromeColors(theme: RivetTheme): ChromeColors {
  return {
    promptBorder: theme.dim,
    footerMode: theme.secondary,
    footerHint: theme.muted,
  }
}
