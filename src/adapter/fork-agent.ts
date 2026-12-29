/**
 * 用户面 /fork /branch、/rewind 与 /btw 共用的子会话铸造：
 * 0.4.0 起 ctx.agents.create() 仅用于空会话；带历史前缀的分叉/回退走
 * parent.readonlyView().fork()（无 view 时回退 sessionData.create）+ ctx.agents.createFromData()。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/adapter/fork-agent
 */

import type { Context } from '@deepseek-ai/cordis'
import { buildForkSeed, SessionId, SessionLogOffset, SessionSeq, type Session, type SessionEvent, type SessionOrigin } from '@deepseek-ai/dsh-session'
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

export interface ForkAgentMeta {
  readonly cwd: string
  readonly parentSession: SessionId
  readonly origin?: SessionOrigin
}

export interface StartForkedAgentInput {
  readonly ctx: Context
  readonly parent: Session
  readonly childId: SessionId
  readonly seed: readonly SessionEvent[]
  readonly meta: ForkAgentMeta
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
        options: { at: SessionSeq; meta: ForkAgentMeta },
      ) => Promise<WritableSessionData>
    }
  }).readonlyView?.()
  const lastSeedEvent = seed[seed.length - 1]
  const forkAt = SessionSeq(lastSeedEvent !== undefined ? lastSeedEvent.seq : seed.length - 1)
  if (typeof view?.fork === 'function') {
    const data = await view.fork(childId, { at: forkAt, meta })
    return ctx.agents.createFromData(data, startOpts)
  }
  const sessionData = (ctx.reflect?.get('sessionData', false) ?? (ctx as { sessionData?: unknown }).sessionData) as {
    create?: (
      id: SessionId,
      headerMeta: ForkAgentMeta & { readonly isSeeded: true },
      options: { seed: readonly SessionEvent[]; inheritedEventCount: SessionLogOffset },
    ) => Promise<WritableSessionData>
  } | undefined
  if (typeof sessionData?.create === 'function') {
    // 无 readonlyView().fork 时自行经 buildForkSeed 闭合可能未结束的回合，与宿主 fork 契约保持一致。
    const sourceEvents = parent.snapshotEvents()
    const closedSeed = sourceEvents.length > forkAt && sourceEvents[forkAt]?.seq === forkAt
      ? buildForkSeed(sourceEvents, forkAt)
      : seed
    const data = await sessionData.create(
      childId,
      { ...meta, isSeeded: true },
      { seed: closedSeed, inheritedEventCount: SessionLogOffset(seed.length) },
    )
    return ctx.agents.createFromData(data, startOpts)
  }
  throw new Error('宿主未装配 sessionData（且源会话无 readonlyView.fork），无法创建带历史的分叉会话')
}

function childAgentRuntimeConfig(
  ctx: Context,
  parent: Session,
  parentSessionId: SessionId,
): Pick<StartForkedAgentInput, 'agentOptions' | 'setup'> {
  const parentAgent = ctx.agents.get(parentSessionId)
  // live Agent 的 pending 选择优先；seed 由 AgentModel 自己折出 pending/lastUsed，
  // agentOptions 只兜底 options-only 或 registry 中已不存在父 agent 的情况。
  const selection = parentAgent?.model?.current() ?? resumeModelSelection(
    parent.requestHeader()?.config,
    () => ctx.agentDefaultModel.currentSelection(),
  )
  return {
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
  }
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
  const childId = SessionId(`session-${randomUUID()}`)
  const handle = await startForkedOrEmptyAgent({
    ctx,
    parent,
    childId,
    seed: spec.seed,
    meta: spec.meta,
    ...childAgentRuntimeConfig(ctx, parent, parentSessionId),
  })
  return { childId, handle }
}

/**
 * 从父会话指定切点 `cutSeq` 派生一个 `origin: 'rewind'` 子会话（0.4.0 契约）。
 * `cutSeq < 0` 时建空白子会话（仍保留父血缘、模型与 preset）；`cutSeq >= 0` 时
 * 继承 `[0..cutSeq]` 事件前缀。创建失败不修改父会话。
 *
 * @param ctx - 提供 agents.create / createFromData / agentDefaultModel。
 * @param parent - 源 live 会话。
 * @param parentSessionId - 血缘 id（当前活跃会话）。
 * @param cutSeq - 保留前缀的最后事件 seq；-1 表示从空白起点派生。
 * @param fallbackCwd - header.cwd 缺失时的工作区。
 */
export async function createRewoundAgent(
  ctx: Context,
  parent: Session,
  parentSessionId: SessionId,
  cutSeq: number,
  fallbackCwd: string,
): Promise<ForkedAgent> {
  let seed: readonly SessionEvent[] = []
  if (cutSeq >= 0) {
    const events = parent.snapshotEvents()
    const cutIdx = events.findIndex(event => event.seq === cutSeq)
    if (cutIdx < 0) {
      throw new Error(`找不到回退切点 seq ${cutSeq}`)
    }
    seed = events.slice(0, cutIdx + 1)
  }
  const childId = SessionId(`session-${randomUUID()}`)
  const handle = await startForkedOrEmptyAgent({
    ctx,
    parent,
    childId,
    seed,
    meta: {
      cwd: parent.header.cwd ?? fallbackCwd,
      parentSession: parentSessionId,
      origin: 'rewind',
    },
    ...childAgentRuntimeConfig(ctx, parent, parentSessionId),
  })
  return { childId, handle }
}

/**
 * 丢弃一个尚未切换挂载的 rewind 子会话：先释放 live handle，若持久化后端支持
 * delete，则尽力通过 `reserveDeletion` 删除已落盘的子会话，避免失败路径留下孤儿条目。
 * 清理异常一律吞并，不掩盖触发回滚的原始错误。
 */
export async function discardRewoundAgent(ctx: Context, rewound: ForkedAgent): Promise<void> {
  await rewound.handle.dispose().catch(() => { /* 忽略释放异常，继续尽力清理持久化 */ })
  const persistence = (ctx.reflect?.get('sessionPersistence', false) ?? (ctx as { sessionPersistence?: unknown }).sessionPersistence) as {
    capabilities?: () => { readonly delete?: boolean }
    reserveDeletion?: (id: SessionId) => Promise<{ delete(): Promise<void>; release(): Promise<void> }>
  } | undefined
  if (persistence?.capabilities?.().delete !== true || typeof persistence.reserveDeletion !== 'function') {
    return
  }
  try {
    const reservation = await persistence.reserveDeletion(rewound.childId)
    try {
      await reservation.delete()
    } catch {
      await reservation.release().catch(() => { /* 忽略释放异常 */ })
    }
  } catch {
    // 清理是尽力而为，不得覆盖原始错误。
  }
}
