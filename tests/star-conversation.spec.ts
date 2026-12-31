import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isColorSuppressed, setColorSuppressed } from '../src/engine/ansi.js'
import { StreamRenderer } from '../src/engine/stream-renderer.js'
import { formatApprovalCard } from '../src/format/approval-card.js'
import { formatPermissionDiff } from '../src/format/permission-diff.js'
import { formatToolCardLive } from '../src/format/tool-card.js'
import { formatToolViewCard } from '../src/format/tool-view-card.js'
import { formatUserMessage } from '../src/format/user-message.js'
import { resetTermCapsCache } from '../src/term-caps.js'
import { getTheme, STAR_COLORS } from '../src/theme.js'
import { displayWidth } from '../src/width.js'
import { stripSgr } from './helpers/ansi.js'
import { pinTuiEnvBaseline } from './env-baseline.js'

pinTuiEnvBaseline()
const theme = { ...getTheme(3), star: true, surface: STAR_COLORS.bg }
const suppressed = isColorSuppressed()
beforeEach(() => {
  vi.stubEnv('RIVET_ASCII_UI', '0')
  resetTermCapsCache()
  setColorSuppressed(false)
})
afterEach(() => {
  vi.unstubAllEnvs()
  resetTermCapsCache()
  setColorSuppressed(suppressed)
})

describe('紫鲸会话区', () => {
  it('消息色块保留完整引用，宽字符折行后仍在内边距内', () => {
    const rows = formatUserMessage({ content: '@file:src/lru.ts 修复过期键未删除的问题', width: 32 }, theme)
    expect(rows.length).toBeGreaterThan(3)
    expect(rows.every(r => displayWidth(r) === 29)).toBe(true)
    expect(stripSgr(rows.join('\n'))).toContain('❯  @file:src/lru.ts')
    expect(rows[1]).toContain('48;2;34;35;63')
  })

  it('同一段落重复命中流式缓存时，每条回复只在开头打一次星标', () => {
    const commits: string[] = []
    const stream = new StreamRenderer({
      getTheme: () => theme, getThemeKey: () => 'star', getColumns: () => 30,
      commit: s => commits.push(stripSgr(s)),
    })
    expect(stripSgr(stream.getLiveTailLines(2, '文本')[0]!)).toContain('✦  文本')
    stream.push('检查缓存\n\n检查缓存')
    expect(stream.getLiveTailLines(2)[0]).not.toContain('✦')
    stream.finalize()
    stream.push('检查缓存\n\n1. 过期\n2. 清理')
    stream.finalize()
    expect(commits[0]).toBe('    ✦  检查缓存')
    expect(commits[1]).toBe('       检查缓存')
    expect(commits[2]).toBe(commits[0])
    expect(commits[3]).toContain('1.  过期')
    expect(commits[3]).toContain('2.  清理')
  })

  it('读取按实际返回窗口显示计数，单文件变更复用精确行统计', () => {
    const base = { columns: 116, content: '正文', argumentsRaw: '{}', isError: false }
    const path = 'src/lru-cache.ts'
    const read = formatToolViewCard({ ...base, toolName: 'read_file', resultView: {
      card: 'read', path, totalLines: 86, offset: 10, lines: [{ number: 10, text: 'const a = 1' }],
    } }, theme).map(stripSgr)
    expect(read).toEqual(['    ✓  读取  src/lru-cache.ts    1/86 行'])
    const patch = formatToolViewCard({ ...base, toolName: 'edit_file', resultView: {
      card: 'diff', diffs: [{ path, oldText: 'a', newText: 'b\nc' }],
    } }, theme).map(stripSgr)
    expect(patch).toEqual(['    ✓  修改  src/lru-cache.ts    +2  −1'])
    const failure = formatToolViewCard({ ...base, toolName: 'read_file', isError: true, content: '读取失败' }, theme)
    expect(stripSgr(failure.join(''))).toContain('读取失败')
  })

  it('运行中工具只输出实际的命令和日志，不画占位空行', () => {
    const tool = { toolName: 'bash', toolInput: { command: 'npm test' }, columns: 50, elapsedMs: 2400 }
    expect(formatToolCardLive(tool, theme)).toHaveLength(1)
    const rows = formatToolCardLive({ ...tool, outputTail: 'node --test tests/lru.test.ts' }, theme).map(stripSgr)
    expect(rows[0]).toContain('运行  npm test   2.4s')
    expect(rows[1]).toContain('└─  node --test tests/lru.test.ts')
  })
})

describe('紫鲸审批', () => {
  const toolName = 'str_replace_editor'
  const args = { command: 'str_replace', path: 'src/lru.ts', old_str: 'keep\nold\nend', new_str: 'keep\nnew\nadded\nend' }
  it('有真实起点时按新旧文件分别编号，无起点时不虚构行号', () => {
    const preview = (start_line?: number) => formatPermissionDiff({
      columns: 110, toolName, arguments: JSON.stringify({ ...args, start_line }),
    }, theme)!
    expect(stripSgr(preview().join('\n'))).not.toMatch(/\d +[-+]  old/)
    const diffLines = preview(18)
    const lines = formatApprovalCard({ columns: 110, maxRows: 15, diffLines, toolName }, theme)
    const text = stripSgr(lines.join('\n'))
    expect(text).toContain('src/lru.ts    +2  −1')
    expect(text).toContain('19   -  old')
    expect(text).toContain('19   +  new')
    expect(text).toContain('20   +  added')
    expect(lines.join('')).toContain('48;2;64;37;56')
    expect(lines.join('')).toContain('48;2;23;55;54')
    expect(text).toContain('允许一次')
    expect(text).toContain('拒绝并说明')
    expect(text).not.toContain('命令前缀')
    expect(lines.length).toBeLessThanOrEqual(15)
  })
  it('窄屏和短屏保留关键决策键，颜色关闭时正负号与键位仍可读', () => {
    setColorSuppressed(true)
    const diffLines = formatPermissionDiff({ arguments: JSON.stringify(args), toolName }, theme)
    for (const columns of [3, 8, 15, 30, 45, 60, 80, 110]) {
      for (const maxRows of [3, 5, 10, 15]) {
        const lines = formatApprovalCard({ columns, maxRows, toolName, diffLines }, theme)
        const text = stripSgr(lines.join('\n'))
        for (const key of ['y', 'n', 'Esc']) expect(text).toContain(key)
        expect(lines.length).toBeLessThanOrEqual(maxRows)
        expect(lines.every(l => displayWidth(l) <= columns)).toBe(true)
        expect(lines.join('')).not.toMatch(/(?:38|48);[25];/)
      }
    }
    expect(stripSgr(diffLines!.join(''))).toContain('-  old')
    expect(stripSgr(diffLines!.join(''))).toContain('+  new')
  })
  it('按权限投影呈现命令前缀与反馈输入态', () => {
    const base = { toolName: 'bash', columns: 95, keyHintSegments: ['y 允许', 'n 拒绝', 'p 此命令不再问', 'esc 取消'] }
    const normal = stripSgr(formatApprovalCard(base, theme).join(''))
    expect(normal).toContain('本会话记住命令前缀')
    expect(normal).not.toContain('本会话放行')
    expect(normal).toContain('diff 不可见')
    expect(stripSgr(formatApprovalCard({ ...base, feedback: true }, theme).join(''))).toContain('Enter 提交反馈')
  })
})
