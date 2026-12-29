import { describe, expect, it } from 'vitest'
import type { Session, SessionEvent, SessionId } from '@deepseek-ai/dsh-session'
import { forkAgentSpec, liveForkSeed, resolveRewindCutSeq } from '../src/adapter/sessions.js'

function ev(type: string, seq = 0): SessionEvent {
  return { seq, time: seq, type } as SessionEvent
}

describe('liveForkSeed', () => {
  it('空日志 → 空 seed', () => {
    expect(liveForkSeed([])).toEqual([])
  })

  it('无 open turn → 原样返回（含 turn/end 之后的标题事件）', () => {
    const events = [ev('turn/start'), ev('user/message'), ev('turn/end'), ev('session/title')]
    expect(liveForkSeed(events)).toBe(events)
  })

  it('open turn → 抛「回合未结束」', () => {
    expect(() => liveForkSeed([ev('turn/start'), ev('user/message')])).toThrow('回合未结束')
  })
})

describe('forkAgentSpec', () => {
  it('拼 seed + 血缘 meta；cwd 缺失回落 fallback', () => {
    const log = [ev('turn/start'), ev('turn/end')]
    const parent = {
      id: 'session-parent' as SessionId,
      header: { id: 'session-parent', version: 0, createdAt: 1, isSeeded: false },
      events: log,
      snapshotEvents: () => log,
    } as unknown as Session
    const spec = forkAgentSpec(parent, '/ws')
    expect(spec.seed).toHaveLength(2)
    // 0.4.0 wire：meta 只带 cwd + parentSession；isSeeded 由 readonlyView().fork / sessionData 侧打标
    expect(spec.meta).toEqual({
      cwd: '/ws',
      parentSession: 'session-parent',
    })
    expect(spec.inheritedEventCount).toBe(2)
  })
})

describe('resolveRewindCutSeq', () => {
  it('选中首条用户消息（前无前置事件）→ 返回 -1（从空白起点派生）', () => {
    const log = [
      ev('turn/start', 0),
      ev('user/message', 1),
      ev('assistant/message', 2),
      ev('turn/end', 3),
    ]
    expect(resolveRewindCutSeq(log, 1)).toBe(-1)
  })

  it('选中首条用户消息但 turn/start 前有元数据事件 → 保留前置元数据', () => {
    const log = [
      ev('model/selection', 0),
      ev('turn/start', 1),
      ev('user/message', 2),
      ev('turn/end', 3),
    ]
    expect(resolveRewindCutSeq(log, 2)).toBe(0)
  })

  it('选中第 2 回合用户消息 → 切在第 2 回合 turn/start 之前（保留第 1 回合及回合间标题）', () => {
    const log = [
      ev('turn/start', 0),
      ev('user/message', 1),
      ev('assistant/message', 2),
      ev('turn/end', 3),
      ev('session/title', 4),
      ev('turn/start', 5),
      ev('user/message', 6),
      ev('assistant/message', 7),
      ev('turn/end', 8),
    ]
    expect(resolveRewindCutSeq(log, 6)).toBe(4)
  })

  it('选中回合中途 steer 用户消息 → 切在该消息之前（保留同回合更早步骤）', () => {
    const log = [
      ev('turn/start', 0),
      ev('user/message', 1),
      ev('step/start', 2),
      ev('assistant/message', 3),
      ev('step/end', 4),
      ev('user/message', 5),
      ev('step/start', 6),
      ev('assistant/message', 7),
      ev('turn/end', 8),
    ]
    expect(resolveRewindCutSeq(log, 5)).toBe(4)
  })

  it('不在任何 turn 内的检查点 → 切在其自身之前', () => {
    const log = [ev('user/message', 0), ev('user/message', 1)]
    expect(resolveRewindCutSeq(log, 0)).toBe(-1)
    expect(resolveRewindCutSeq(log, 1)).toBe(0)
  })

  it('检查点 seq 不存在 → 抛错（fail loud）', () => {
    expect(() => resolveRewindCutSeq([ev('turn/start', 0)], 99)).toThrow('找不到回退检查点 seq 99')
  })
})
