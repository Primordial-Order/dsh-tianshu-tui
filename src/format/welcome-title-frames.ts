/**
 * 生成物：scripts/generate-welcome-title.mjs 产出，勿手改。
 *
 * 欢迎页标题艺术字（生成期固化，运行时零依赖）：
 * - STAR_TITLE_ART：star 风格，standard = 半块像素字，mini = 文字。
 * - BLUE_TITLE_ART：blue 风格，wide = ANSI Shadow 宽档、mid =
 *   Standard 中档（宽/中档副标纯文本），mini = Mini 窄档。
 * welcome.ts 按右栏宽度选档（放不下窄档则回落紧凑单列）。换字体/文本改
 * ARTS 后重跑本脚本。
 */

/** 一档标题艺术字。 */
export interface StarTitleArtVariant {
  /** 主标艺术行。 */
  readonly title: readonly string[]
  /** 副标艺术行。 */
  readonly subtitle: readonly string[]
  /** 档宽（主/副标最长行，列）。 */
  readonly width: number
}

/** star 风格标题艺术字（standard 宽档 / mini 窄档）。 */
export const STAR_TITLE_ART: { readonly standard: StarTitleArtVariant; readonly mini: StarTitleArtVariant } = {
  standard: {
    title: [
    '███████ ████  ▄███▄  ██▄  ██ ▄█████ ██  ██ ██  ██',
    '  ███    ██  ██   ██ ███▄ ██ ██     ██  ██ ██  ██',
    '  ███    ██  ██▄▄▄██ ██ █▄██ ▀████▄ ██████ ██  ██',
    '  ███    ██  ██▀▀▀██ ██  ███     ██ ██  ██ ██  ██',
    '  ███   ████ ██   ██ ██   ██ █████▀ ██  ██ ▀████▀',
  ],
    subtitle: [
    'DeepSeek Harness',
  ],
    width: 49,
  },
  mini: {
    title: [
    'TIANSHU',
  ],
    subtitle: [
    'DeepSeek Harness',
  ],
    width: 16,
  },
}

/** blue 风格标题艺术字（wide = ANSI Shadow / mid = Standard / mini = Mini，宽→窄）。 */
export const BLUE_TITLE_ART: { readonly wide: StarTitleArtVariant; readonly mid: StarTitleArtVariant; readonly mini: StarTitleArtVariant } = {
  wide: {
    title: [
    '██████╗ ███████╗███████╗██████╗ ███████╗███████╗███████╗██╗  ██╗',
    '██╔══██╗██╔════╝██╔════╝██╔══██╗██╔════╝██╔════╝██╔════╝██║ ██╔╝',
    '██║  ██║█████╗  █████╗  ██████╔╝███████╗█████╗  █████╗  █████╔╝',
    '██║  ██║██╔══╝  ██╔══╝  ██╔═══╝ ╚════██║██╔══╝  ██╔══╝  ██╔═██╗',
    '██████╔╝███████╗███████╗██║     ███████║███████╗███████╗██║  ██╗',
    '╚═════╝ ╚══════╝╚══════╝╚═╝     ╚══════╝╚══════╝╚══════╝╚═╝  ╚═╝',
  ],
    subtitle: [
    '< Harness >',
  ],
    width: 64,
  },
  mid: {
    title: [
    '  ____                 ____            _',
    ' |  _ \\  ___  ___ _ __/ ___|  ___  ___| | __',
    ' | | | |/ _ \\/ _ \\ \'_ \\___ \\ / _ \\/ _ \\ |/ /',
    ' | |_| |  __/  __/ |_) |__) |  __/  __/   <',
    ' |____/ \\___|\\___| .__/____/ \\___|\\___|_|\\_\\',
    '                 |_|',
  ],
    subtitle: [
    '< Harness >',
  ],
    width: 44,
  },
  mini: {
    title: [
    '  _               __',
    ' | \\  _   _  ._  (_   _   _  |',
    ' |_/ (/_ (/_ |_) __) (/_ (/_ |<',
    '             |',
  ],
    subtitle: [
    ' /   |_|  _. ._ ._   _   _  _   \\',
    ' \\   | | (_| |  | | (/_ _> _>   /',
  ],
    width: 33,
  },
}
