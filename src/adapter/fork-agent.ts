/**
 * 用户面 /fork /branch 与 /btw 共用的子会话铸造：
 * 0.4.0 起 ctx.agents.create() 仅用于空会话；带历史前缀的分叉走
 * parent.readonlyView().fork()（无 view 时回退 sessionData.create）+ ctx.agents.createFromData()。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/adapter/fork-agent
 */

import type { Context } from '@deepseek-ai/cordis'
import { SessionId, SessionLogOffset, SessionSeq, type Session, type SessionEvent } from '@deepseek-ai/dsh-session'
import { installModelSelection, type AgentHandle } from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-agent-default-model'
import { randomUUID } from 'node:crypto'
import { resumeModelSelection } from '../controllers/session-manager.js'
import { forkAgentSpec } from './sessions.js'
import { joinPreset, presetJoinFacet } from './preset-join.js'

type StartOpts = NonNullable<Parameters<Context['agents']['createFromData']>[1]>
type WritableSessionData = Parameters<Context['agents']['createFromData']>[0]

export interface ForkedAgent {
  childId: SessionId
  handle: AgentHandle
}

export interface StartForkedAgentInput {
  readonly ctx: Context
  readonly parent: Session
  readonly childId: SessionId
  readonly seed: readonly SessionEvent[]
  readonly meta: { readonly cwd: string; readonly parentSession: SessionId }
  readonly agentOptions: StartOpts['agentOptions']
  readonly setup: NonNullable<StartOpts['setup']>
}

/**
 * 按 0.4.0 契约启动空子会话或带历史分叉子会话。
 */
export async function startForkedOrEmptyAgent(input: StartForkedAgentInput): Promise<AgentHandle> {
  const { ctx, parent, childId, seed, meta, agentOptions, setup } = input
  const startOpts: StartOpts = {
    ...(agentOptions === undefined ? {} : { agentOptions }),
    setup,
  }
  if (seed.length === 0) {
    return ctx.agents.create({
      sessionId: childId,
      meta,
      ...startOpts,
    })
  }
  const view = (parent as {
    readonlyView?: () => {
      fork?: (
        id: SessionId,
        options: { at: SessionSeq; meta: { cwd: string; parentSession: SessionId } },
      ) => Promise<WritableSessionData>
    }
  }).readonlyView?.()
  if (typeof view?.fork === 'function') {
    const data = await view.fork(childId, { at: SessionSeq(seed.length - 1), meta })
    return ctx.agents.createFromData(data, startOpts)
  }
  const sessionData = (ctx.reflect?.get('sessionData', false) ?? (ctx as { sessionData?: unknown }).sessionData) as {
    create?: (
      id: SessionId,
      headerMeta: { cwd: string; parentSession: SessionId; isSeeded: true },
      options: { seed: readonly SessionEvent[]; inheritedEventCount: SessionLogOffset },
    ) => Promise<WritableSessionData>
  } | undefined
  if (typeof sessionData?.create === 'function') {
    const data = await sessionData.create(
      childId,
      { ...meta, isSeeded: true },
      { seed, inheritedEventCount: SessionLogOffset(seed.length) },
    )
    return ctx.agents.createFromData(data, startOpts)
  }
  throw new Error('宿主未装配 sessionData（且源会话无 readonlyView.fork），无法创建带历史的分叉会话')
}

/**
 * 从父会话铸一个带历史的 child agent（create 失败不改父会话）。
 * @param ctx - 提供 agents.create / createFromData / agentDefaultModel。
 * @param parent - 源 live 会话。
 * @param parentSessionId - 血缘 id（当前活跃会话，不一定等于 parent.id）。
 * @param fallbackCwd - header.cwd 缺失时的工作区。
 */
export async function createForkedAgent(
  ctx: Context,
  parent: Session,
  parentSessionId: SessionId,
  fallbackCwd: string,
): Promise<ForkedAgent> {
  const spec = forkAgentSpec(parent, fallbackCwd, parentSessionId)
  const parentAgent = ctx.agents.get(parentSessionId)
  // live Agent 的 pending 选择优先；seed 由 AgentModel 自己折出 pending/lastUsed，
  // agentOptions 只兜底 options-only 或 registry 中已不存在父 agent 的情况。
  const selection = parentAgent?.model?.current() ?? resumeModelSelection(
    parent.requestHeader()?.config,
    () => ctx.agentDefaultModel.currentSelection(),
  )
  const childId = SessionId(`session-${randomUUID()}`)
  const handle = await startForkedOrEmptyAgent({
    ctx,
    parent,
    childId,
    seed: spec.seed,
    meta: spec.meta,
    agentOptions: { ...selection },
    setup: async (agentCtx) => {
      installModelSelection(agentCtx)
      await joinPreset({
        facet: presetJoinFacet(ctx),
        agentCtx,
        mode: 'child',
        parentCtx: parentAgent?.ctx,
      })
    },
  })
  return { childId, handle }
}
