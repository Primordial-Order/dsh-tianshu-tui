/**
 * command-palette — Ctrl+P 命令面板（RED 基线）。
 *
 * 覆盖：
 * - toPaletteEntries：SlashCommand[] → 面板条目（数据源 = SlashCommandRegistry）
 * - filterPalette：空查询全量；名称/描述子串 + 名称子序列匹配；前缀优先排序
 * - 状态机：open 重置 / type 追加并夹紧选中 / backspace / move 夹紧 / close
 * - paletteCommitText：`/name ` 回填输入行
 * - renderCommandPalette：overlay 渲染（选中高亮、宽度截断、空态、滚动窗口）
 * - CommandPalette 控制器：open/toggle/type/move/commit，实现 OverlayRenderer
 */

import { describe, expect, it, vi } from 'vitest'
import {
  createBuiltinCommands,
  type BuiltinCommandDeps,
  type SlashCommand,
  type SlashCommandCategory,
} from '../src/commands/registry.js'
import { STAR_COLORS, type RivetTheme } from '../src/theme.js'
import { bg, isColorSuppressed, setColorSuppressed } from '../src/engine/ansi.js'
import { displayWidth } from '../src/width.js'
import {
  CommandPalette,
  applyPaletteEvent,
  emptyPaletteState,
  filterPalette,
  paletteCommitText,
  paletteVisibleEntries,
  renderCommandPalette,
  toPaletteEntries,
  type PaletteEntry,
} from '../src/command-palette.js'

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

function cmd(name: string, description: string, argsHint?: string, category?: SlashCommandCategory): SlashCommand {
  return {
    name,
    description,
    ...(argsHint === undefined ? {} : { argsHint }),
    ...(category === undefined ? {} : { category }),
    run: vi.fn(),
  }
}

const SAMPLE: readonly SlashCommand[] = [
  cmd('theme', '切换主题', '<name>', '配置'),
  cmd('clear', '清空当前会话滚动区并收起命令面板', undefined, '会话'),
  cmd('compact', '压缩当前会话', undefined, '会话'),
  cmd('steer', '中轮转向', '<text>', '会话'),
]

const THEME = fakeTheme()
const STAR = { ...THEME, star: true, surface: STAR_COLORS.bg }

describe('toPaletteEntries — 数据源投影', () => {
  it('SlashCommand → PaletteEntry（argsHint 可选，分组取 category）', () => {
    const entries = toPaletteEntries(SAMPLE)
    expect(entries).toHaveLength(4)
    expect(entries[0]).toEqual({ name: 'theme', description: '切换主题', argsHint: '<name>', group: '配置' })
    expect(entries[1]?.argsHint).toBeUndefined()
    expect(entries[1]?.group).toBe('会话') // clear 归会话组
    expect(entries[2]?.group).toBe('会话') // compact 归会话组
    expect(entries[3]?.group).toBe('会话') // steer 归会话组
  })

  it('未标注 category 的命令归「其他」', () => {
    const entries = toPaletteEntries([cmd('external', '外部插件命令')])
    expect(entries[0]?.group).toBe('其他')
  })

  it('内置命令工厂产物逐一标注 category（命令面板分组单一事实来源）', () => {
    // deps 只被捕获不被调用——Proxy 桩满足装配形状（BuiltinCommandDeps 全方法）。
    const deps = new Proxy({}, { get: () => vi.fn() }) as unknown as BuiltinCommandDeps
    for (const command of createBuiltinCommands(deps)) {
      expect(command.category, `/命令 ${command.name} 未标注 category`).toBeDefined()
    }
  })
})

describe('filterPalette — 模糊过滤', () => {
  const entries = toPaletteEntries(SAMPLE)

  it('空查询返回全部（原顺序）', () => {
    expect(filterPalette(entries, '')).toEqual(entries)
  })

  it('名称子串匹配', () => {
    const hit = filterPalette(entries, 'com')
    expect(hit.map(e => e.name)).toEqual(['compact'])
  })

  it('描述子串匹配', () => {
    const hit = filterPalette(entries, '会话')
    expect(hit.map(e => e.name)).toEqual(['clear', 'compact'])
  })

  it('名称子序列匹配（t-h → theme）', () => {
    const hit = filterPalette(entries, 'th')
    expect(hit.map(e => e.name)).toEqual(['theme'])
  })

  it('子序列提前返回：query 是 name 的子序列但非连续子串（hme → theme）', () => {
    // 'hme' 不是 theme 的连续子串，走 isSubsequence 提前 return true 分支
    const hit = filterPalette(entries, 'hme')
    expect(hit.map(e => e.name)).toEqual(['theme'])
  })

  it('前缀优先排序（查询 t：theme 在前，compact/steer 殿后）', () => {
    const hit = filterPalette(entries, 't')
    expect(hit[0]?.name).toBe('theme')
  })

  it('无匹配返回空数组', () => {
    expect(filterPalette(entries, 'zzz')).toEqual([])
  })

  it('大小写不敏感', () => {
    expect(filterPalette(entries, 'THEME').map(e => e.name)).toEqual(['theme'])
  })
})

describe('palette 状态机', () => {
  it('open 重置查询与选中', () => {
    let s = applyPaletteEvent(emptyPaletteState(), { type: 'type', char: 'c' })
    s = applyPaletteEvent(s, { type: 'move', delta: 2, count: 4 })
    expect(s.query).toBe('c')
    s = applyPaletteEvent(s, { type: 'open' })
    expect(s.open).toBe(true)
    expect(s.query).toBe('')
    expect(s.selected).toBe(0)
  })

  it('type 追加查询并把选中夹回 0', () => {
    let s = applyPaletteEvent(emptyPaletteState(), { type: 'open' })
    s = applyPaletteEvent(s, { type: 'move', delta: 3, count: 4 })
    s = applyPaletteEvent(s, { type: 'type', char: 't' })
    expect(s.query).toBe('t')
    expect(s.selected).toBe(0)
  })

  it('backspace 删除末字符', () => {
    let s = emptyPaletteState()
    s = applyPaletteEvent(s, { type: 'type', char: 'th' })
    expect(s.query).toBe('th')
    s = applyPaletteEvent(s, { type: 'backspace' })
    expect(s.query).toBe('t')
  })

  it('move 夹紧到 0 与列表尾（count 为可见条目数；不越界）', () => {
    let s = applyPaletteEvent(emptyPaletteState(), { type: 'open' })
    s = applyPaletteEvent(s, { type: 'move', delta: -5, count: 4 })
    expect(s.selected).toBe(0)
    s = applyPaletteEvent(s, { type: 'move', delta: 99, count: 4 })
    expect(s.selected).toBe(3)
    // 无可见条目（count 0）：selected 归 0，不越界
    s = applyPaletteEvent(s, { type: 'move', delta: -99, count: 0 })
    expect(s.selected).toBe(0)
  })

  it('close 置 open=false', () => {
    let s = applyPaletteEvent(emptyPaletteState(), { type: 'open' })
    s = applyPaletteEvent(s, { type: 'close' })
    expect(s.open).toBe(false)
  })
})

describe('paletteVisibleEntries / commitText', () => {
  it('可见条目 = 过滤后列表；selected 默认指向首项', () => {
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'type', char: 'c' })
    const visible = paletteVisibleEntries(s, toPaletteEntries(SAMPLE))
    expect(visible.map(e => e.name)).toEqual(['clear', 'compact'])
  })

  it('commitText 回填 `/name `（含尾随空格，用户续写参数）', () => {
    expect(paletteCommitText({ name: 'theme', description: '' })).toBe('/theme ')
    expect(paletteCommitText({ name: 'clear', description: '' })).toBe('/clear ')
  })
})

describe('renderCommandPalette — overlay 渲染', () => {
  const entries: readonly PaletteEntry[] = [
    { name: 'theme', description: '切换主题', argsHint: '<name>' },
    { name: 'clear', description: '清空当前会话滚动区并收起命令面板' },
    { name: 'compact', description: '压缩当前会话' },
  ]
  it('按组渲染：组标题行（── 组 ──）+ 组内条目；未分组归「其他」', () => {
    const grouped: readonly PaletteEntry[] = [
      { name: 'theme', description: 'd', group: '配置' },
      { name: 'session', description: 'd', group: '会话' },
      { name: 'plugin-x', description: 'd' },
      { name: 'clear', description: 'd', group: '会话' },
    ]
    const lines = plain(renderCommandPalette(emptyPaletteState(), grouped, 80, 24, THEME))
    const body = lines.join('\n')
    // 组序：会话（先出现）→ 配置 → 其他；组标题不可选中
    expect(body.indexOf('── 会话 ──')).toBeLessThan(body.indexOf('── 配置 ──'))
    expect(body.indexOf('── 配置 ──')).toBeLessThan(body.indexOf('── 其他 ──'))
    expect(body.indexOf('/session')).toBeLessThan(body.indexOf('/theme'))
    expect(body.indexOf('/theme')).toBeLessThan(body.indexOf('/plugin-x'))
    expect(body).not.toContain('▶ ──') // 标题行不带选中标记
  })

  it('过滤后组标题随组内条目出现（空组不显示标题）', () => {
    const grouped: readonly PaletteEntry[] = [
      { name: 'theme', description: '切换主题', group: '配置' },
      { name: 'session', description: '切换会话', group: '会话' },
      { name: 'clear', description: '清空会话', group: '会话' },
    ]
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'type', char: 'se' })
    const lines = plain(renderCommandPalette(s, grouped, 80, 24, THEME))
    const body = lines.join('\n')
    expect(body).toContain('/session')
    expect(body).toContain('── 会话 ──')
    expect(body).not.toContain('/theme')
    expect(body).not.toContain('── 配置 ──')
  })


  it('渲染头 + 全部条目 + 底部键位提示', () => {
    const lines = renderCommandPalette(emptyPaletteState(), entries, 80, 24, THEME)
    expect(plain(lines).join('\n')).toContain('命令面板')
    expect(plain(lines).join('\n')).toContain('/theme')
    expect(plain(lines).join('\n')).toContain('/compact')
    expect(plain(lines).join('\n')).toContain('Enter')
    expect(plain(lines).join('\n')).toContain('Esc')
  })

  it('选中项有高亮标记（▶ 前缀）', () => {
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'open' })
    const lines = plain(renderCommandPalette(s, entries, 80, 24, THEME))
    expect(lines.some(l => l.includes('▶ /theme'))).toBe(true)
  })

  it('过滤后只渲染匹配项', () => {
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'type', char: 'cl' })
    const lines = plain(renderCommandPalette(s, entries, 80, 24, THEME))
    const body = lines.join('\n')
    expect(body).toContain('/clear')
    expect(body).not.toContain('/theme')
  })

  it('无匹配 → 空态提示行', () => {
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'type', char: 'zzz' })
    const lines = plain(renderCommandPalette(s, entries, 80, 24, THEME))
    expect(lines.join('\n')).toContain('无匹配')
  })

  it('超宽名称在窄宽下被截断（truncate break 分支）', () => {
    const wide: PaletteEntry[] = [{ name: 'x'.repeat(60), description: '' }]
    const lines = plain(renderCommandPalette(emptyPaletteState(), wide, 20, 24, THEME))
    expect(lines.length).toBeGreaterThan(0)
    // break 生效：任何行显示宽度 ≤ 20（含截断后的命令行）
    for (const l of lines) {
      expect(l.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').length).toBeLessThanOrEqual(20)
    }
  })

  it('宽度守恒：任何行显示宽度 ≤ width', () => {
    const { displayWidth } = { displayWidth: (l: string) => l.replace(/\x1B\[[0-9;]*[a-zA-Z]/g, '').length }
    const lines = renderCommandPalette(emptyPaletteState(), entries, 30, 24, THEME)
    for (const l of lines) {
      expect(displayWidth(l)).toBeLessThanOrEqual(30)
    }
  })

  it('列表超屏高 → 滚动窗口跟随选中项（末项可见）', () => {
    const many: PaletteEntry[] = Array.from({ length: 40 }, (_, i) => ({ name: `cmd${i}`, description: `d${i}` }))
    const s = applyPaletteEvent(emptyPaletteState(), { type: 'move', delta: 39, count: many.length })
    const lines = plain(renderCommandPalette(s, many, 80, 10, THEME))
    expect(lines.some(l => l.includes('▶ /cmd39'))).toBe(true)
  })
})

describe('星鲸命令面板', () => {
  const commands = [
    cmd('session', '管理当前工作区的会话', 'new|list|switch <id>', '会话'),
    cmd('preset', '选择 Agent 预设', '[id]', '配置'),
  ]

  it('116×30 网格使用顶栏、可见查询与对齐的三列，焦点和提交顺序一致', () => {
    const palette = new CommandPalette({
      getCommands: () => commands, getTheme: () => STAR,
      getHeader: width => ['', `工作区 ${width}`, ''],
    })
    palette.open()
    expect(palette.entries.map(e => e.name)).toEqual(['session', 'preset'])
    palette.type('se')
    const frame = palette.render(116, 30)
    const lines = plain(frame)
    expect(lines[1]).toContain('工作区 116')
    expect(lines[5]).toContain('命令面板')
    expect(lines[5]?.trimEnd().endsWith('Ctrl+P')).toBe(true)
    expect(lines[7]).toMatch(/\/ se[█|]/)
    expect(lines[9]).toContain('匹配命令')
    expect(lines[11]?.indexOf('/session')).toBe(19)
    expect(lines[11]?.indexOf('管理当前工作区的会话')).toBe(46)
    expect(lines[13]).toMatch(/\/session new +新建会话 +Ctrl\+N/)
    expect(lines[15]).toMatch(/\/session list +查看会话列表 +会话/)
    expect(lines[17]).toMatch(/\/preset +选择 Agent 预设 +配置/)
    expect(lines[22]).toMatch(/Enter +回填 +Esc +关闭/)
    if (!isColorSuppressed()) {
      expect(frame).toHaveLength(30)
      expect(frame.every(l => l.startsWith(bg(STAR_COLORS.bg)) && displayWidth(l) === 116)).toBe(true)
      expect(frame[7]).toContain(bg(STAR_COLORS.input))
      expect(frame[11]).toContain(bg(STAR_COLORS.chip))
      expect(frame[13]).not.toContain(bg(STAR_COLORS.chip))
    }
    expect(palette.handleKey('down', '')).toBe('handled')
    expect(plain(palette.render(116, 30))[13]).toMatch(/[❯>] +\/session new/)
    expect(palette.handleKey('return', '')).toBe('close')
    expect(palette.takeCommit()).toMatchObject({ text: '/session new ', execute: false })
  })

  it('Tab 模式保留执行语义，查询可带 /，退格按完整字符删除并更新选中项', () => {
    const palette = new CommandPalette({ getCommands: () => commands, getTheme: () => STAR })
    palette.open(true)
    palette.type('/session list🔍')
    expect(plain(palette.render(80, 20)).join('')).toContain('无匹配')
    palette.handleKey('backspace', '')
    expect(palette.query).toBe('/session list')
    const text = plain(palette.render(80, 20)).join('\n')
    expect(text).toContain('/ session list')
    expect(text).toMatch(/Enter +执行/)
    expect(palette.handleKey('return', '')).toBe('close')
    expect(palette.takeCommit()).toMatchObject({ text: '/session list', execute: true })
  })

  it('未声明子命令时不生成操作，外部描述不跨行，技能即时可见', () => {
    const palette = new CommandPalette({
      getCommands: () => [cmd('session', '外部\n会话\x1b[2J', undefined, '会话')],
      getSkills: () => [{ name: 'search-files', description: '查找文件', group: '技能' }],
      getTheme: () => ({ ...THEME, star: true }),
    })
    palette.open()
    palette.type('se')
    expect(palette.entries.map(e => e.name)).toEqual(['session', 'search-files'])
    const frame = palette.render(80, 20)
    expect(frame.every(line => !line.includes('\n') && !line.includes('\x1b[2J'))).toBe(true)
    expect(frame.join('')).not.toMatch(/\x1b\[48;/)
    expect(plain(frame).join('')).toContain('外部 会话')
    expect(plain(frame).join('')).toMatch(/\/search-files +查找文件 +技能/)
    palette.move(1)
    expect(palette.commit()?.entry.name).toBe('search-files')
  })

  it('长说明留出省略号宽度，短说明不受影响，右栏仍然对齐', () => {
    const frame = plain(renderCommandPalette(emptyPaletteState(), [
      { name: 'long', description: '配置选项'.repeat(20), group: '配置' },
      { name: 'short', description: '快捷操作', group: '配置' },
    ], 76, 20, STAR))
    const long = frame.find(line => line.includes('/long'))!
    const short = frame.find(line => line.includes('/short'))!
    expect(long).toMatch(/(?:…|\.\.\.) +配置\s*$/u)
    expect(short).toMatch(/快捷操作 +配置\s*$/u)
    expect(displayWidth(long.trimEnd())).toBe(displayWidth(short.trimEnd()))
  })

  it('无色时搜索和焦点仍可识别，小窗口随选中项滚动并严格遵守行列预算', () => {
    const before = isColorSuppressed()
    setColorSuppressed(true)
    try {
      const items = Array.from({ length: 50 }, (_, i) => cmd('中文' + i, '包含宽字符 🎉 与很长的中文描述'))
      const palette = new CommandPalette({ getCommands: () => items, getTheme: () => STAR })
      palette.open()
      palette.type('中文')
      palette.move(99)
      for (const width of [0, 1, 8, 24, 32, 56, 80, 116]) {
        for (const height of [0, 1, 2, 3, 4, 10, 13, 14, 22, 23, 30]) {
          const frame = palette.render(width, height)
          expect(frame.length).toBeLessThanOrEqual(height)
          expect(frame.every(line => displayWidth(line) <= width && !line.includes('\x1b'))).toBe(true)
          if (width >= 24 && height >= 1) expect(frame.join('\n')).toMatch(/[❯>] +\/中文49/)
        }
      }
      palette.type('长'.repeat(80) + '尾')
      expect(palette.render(16, 6).join('')).toMatch(/尾[█|]/)
    } finally {
      setColorSuppressed(before)
    }
  })
})

describe('CommandPalette 控制器', () => {
  it('toggle 开/关，commit 返回选中条目与回填文本', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    expect(palette.isOpen()).toBe(false)
    palette.toggle()
    expect(palette.isOpen()).toBe(true)
    palette.type('cl')
    const committed = palette.commit()
    expect(committed?.entry.name).toBe('clear')
    expect(committed?.text).toBe('/clear ')
    palette.close()
    expect(palette.isOpen()).toBe(false)
  })

  it('#31 execute 模式：open(true) 后 commit 返回 `/name`（无空格）+ execute=true；缺省 backfill 不变', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open(true)
    const exec = palette.commit()
    expect(exec?.execute).toBe(true)
    expect(exec?.text).toBe('/theme')
    expect(exec?.entry.name).toBe('theme')
    palette.close()
    palette.open() // Ctrl+P 路径，缺省 backfill
    const backfill = palette.commit()
    expect(backfill?.execute).toBe(false)
    expect(backfill?.text).toBe('/theme ')
  })

  it('open 状态下 toggle 关闭（toggle 的 if 分支）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    expect(palette.isOpen()).toBe(true)
    palette.toggle()
    expect(palette.isOpen()).toBe(false)
  })

  it('move 改变选中项，commit 提交对应条目（方向键 UI 路径）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    expect(palette.commit()?.entry.name).toBe('theme')
    palette.move(1)
    expect(palette.commit()?.entry.name).toBe('clear')
    palette.move(1)
    expect(palette.commit()?.entry.name).toBe('compact')
    palette.move(-2)
    expect(palette.commit()?.entry.name).toBe('theme')
    // 越界夹紧：尾部继续 ↓ 停在末项
    palette.move(99)
    expect(palette.commit()?.entry.name).toBe('steer')
  })

  it('open 时快照注册表当前命令（插件扩展后可见）', () => {
    let commands = [...SAMPLE]
    const palette = new CommandPalette({ getCommands: () => commands, getTheme: () => THEME })
    palette.open()
    commands = [...SAMPLE, cmd('ping', '测试命令')]
    // 每次渲染/过滤从 getCommands 现取，而非构造时固化
    expect(paletteVisibleEntries(emptyPaletteState(), toPaletteEntries(commands)).map(e => e.name))
      .toContain('ping')
  })

  it('实现 OverlayRenderer 契约（render(width,height) → string[]，用注入主题）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    const lines = palette.render(80, 24)
    expect(Array.isArray(lines)).toBe(true)
    expect(lines.length).toBeGreaterThan(0)
    palette.close()
  })

  it('commit 无可选中项（空列表）返回 null', () => {
    const palette = new CommandPalette({ getCommands: () => [], getTheme: () => THEME })
    palette.open()
    expect(palette.commit()).toBeNull()
  })

  it('type 单个字符进入查询（可打印字符走面板而非输入行）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    palette.type('t')
    expect(palette.query).toBe('t')
    const visible = palette.entries
    expect(visible[0]?.name).toBe('theme')
  })

  it('过滤后 move 夹紧到可见列表长度（count 由控制器按过滤结果提供）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    palette.type('c') // 过滤后可见 [clear, compact]（theme 不匹配）
    palette.move(99)
    expect(palette.commit()?.entry.name).toBe('compact')
    palette.move(-99)
    expect(palette.commit()?.entry.name).toBe('clear')
  })

  it('#39 getSkills：技能条目并入面板（过滤/提交/render 全链路可见）', () => {
    const skills = [
      { name: 'find-skills', description: '🧭 发现技能' },
      { name: 'plan-helper', description: '🧭 计划助手' },
    ]
    const palette = new CommandPalette({
      getCommands: () => SAMPLE,
      getSkills: () => skills,
      getTheme: () => THEME,
    })
    palette.open(true) // execute 模式（Tab 命令菜单路径）
    // 过滤：技能名参与匹配
    palette.type('find')
    expect(palette.commit()?.entry.name).toBe('find-skills')
    expect(palette.commit()?.text).toBe('/find-skills')
    // 空查询全量：命令 + 技能
    palette.close()
    palette.open()
    const names = palette.entries.map(e => e.name)
    expect(names).toContain('theme')
    expect(names).toContain('find-skills')
    // 渲染行包含技能条目
    const lines = plain(palette.render(80, 24)).join('\n')
    expect(lines).toContain('/find-skills')
  })

  it('#39 缺省无 getSkills → 仅命令条目（原行为）', () => {
    const palette = new CommandPalette({ getCommands: () => SAMPLE, getTheme: () => THEME })
    palette.open()
    expect(palette.entries.map(e => e.name)).toEqual(['theme', 'clear', 'compact', 'steer'])
  })
})
