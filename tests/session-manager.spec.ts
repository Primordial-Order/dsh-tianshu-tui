/**
 * session-manager 单测：AgentOptions fallback 与 rc.1 持久化模型选择。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/tests/session-manager
 */

import { describe, expect, it, vi } from 'vitest'
import { AgentModel, modelSelectionProjectionDefinition, type ModelSelectionProjectionState } from '@deepseek-ai/dsh-agent'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import { SessionId, type Session } from '@deepseek-ai/dsh-session'
import { resumeModelSelection } from '../src/controllers/session-manager.js'

function readModelState(session: Session): ModelSelectionProjectionState {
  let state = modelSelectionProjectionDefinition.init(session.header, session.inheritedEventCount)
  for (const event of session.snapshotEvents()) {
    state = modelSelectionProjectionDefinition.apply(state, event)
  }
  return state
}

describe('resumeModelSelection', () => {
  it('有持久化路由时原样采用，不调用 fallback', () => {
    const fallback = vi.fn(() => ({ provider: 'default', model: 'd' }))
    expect(resumeModelSelection({ provider: 'p', model: 'm' }, fallback)).toEqual({ provider: 'p', model: 'm' })
    expect(fallback).not.toHaveBeenCalled()
  })

  it('持久化路由带 reasoningEffort 时一并带上（AgentOptions 保留完整初始选择）', () => {
    expect(
      resumeModelSelection({ provider: 'p', model: 'm', reasoningEffort: ReasoningEffortId('high') }, () => ({ provider: 'x', model: 'y' })),
    ).toEqual({ provider: 'p', model: 'm', reasoningEffort: 'high' })
  })

  it('缺 reasoningEffort 时不落该键（条件展开，非 undefined 值）', () => {
    const selection = resumeModelSelection({ provider: 'p', model: 'm' }, () => ({ provider: 'x', model: 'y' }))
    expect('reasoningEffort' in selection).toBe(false)
  })

  it('无持久化路由（从未成功发起请求的会话）落 fallback', () => {
    const fallback = vi.fn(() => ({ provider: 'cur', model: 'cur-m' }))
    expect(resumeModelSelection(undefined, fallback)).toEqual({ provider: 'cur', model: 'cur-m' })
    expect(fallback).toHaveBeenCalledTimes(1)
  })
})

describe('AgentModel seed 恢复', () => {
  // TODO(0.3.0): 本用例依赖 Session.create(id, seed, header, inheritedEventCount)。
  // 0.3.0 改为 Session.fromData(data, { mode })，而 SessionData 需实现
  // append/flush/close 整套接口（由持久化后端提供），测试内无法低成本构造。
  // 等确认 dsh-session-store 的 prepare/data 工厂路径后恢复——在该语义无自动化覆盖。
  it.skip('完整 seed 中 pending 覆盖旧 request header 与新 AgentOptions', () => {})
})
