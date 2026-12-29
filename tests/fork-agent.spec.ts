/**
 * fork-agent — child create 的 preset、模型继承与 rc.1 setup 接线。
 */
import { describe, expect, it, vi } from 'vitest'
import { ReasoningEffortId } from '@deepseek-ai/dsh-llm'
import { SessionId } from '@deepseek-ai/dsh-session'
import { createForkedAgent, createRewoundAgent, discardRewoundAgent } from '../src/adapter/fork-agent.js'

describe('createForkedAgent', () => {
  it('优先继承父 Agent 的 pending 完整选择，setup 只安装提示并 composeFrom', async () => {
    const composeFrom = vi.fn(() => 'standard')
    const parentCtx = { parent: 1 }
    const pending = { provider: 'parent-p', model: 'pending-m', reasoningEffort: ReasoningEffortId('low') }
    const parentAgent = {
      ctx: parentCtx,
      model: { current: vi.fn(() => pending), select: vi.fn() },
    }
    const parent = {
      events: [], snapshotEvents(this: { events?: unknown[] }) { return this.events ?? [] },
      header: { cwd: '/w' },
      requestHeader: () => ({ config: { provider: 'used-p', model: 'used-m', reasoningEffort: 'high' } }),
    }
    const agentCtx = { on: vi.fn((_name: string, _handler: unknown) => () => { }) }
    const ctx = {
      agents: {
        get: vi.fn(() => parentAgent),
        create: vi.fn(async (opts: { setup?: (c: unknown) => void | Promise<void> }) => {
          await opts.setup?.(agentCtx)
          return { agent: { session: parent }, dispose: vi.fn() }
        }),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn((name: string) => name === 'agentPresets' ? { mount: vi.fn(), composeFrom } : undefined) },
    }

    const result = await createForkedAgent(ctx as never, parent as never, SessionId('session-parent'), '/w')

    expect(ctx.agents.create).toHaveBeenCalledWith(expect.objectContaining({
      agentOptions: pending,
      meta: { cwd: '/w', parentSession: SessionId('session-parent') },
    }))
    expect(ctx.agentDefaultModel.currentSelection).not.toHaveBeenCalled()
    expect(agentCtx.on.mock.calls.map(call => call[0])).toEqual(['agent/pre-step'])
    expect(composeFrom).toHaveBeenCalledWith(expect.anything(), parentCtx)
    expect(result).not.toHaveProperty('ref')
  })

  it('父 Agent 不在 registry 时以 request header 构造完整 fallback', async () => {
    const parent = {
      events: [], snapshotEvents(this: { events?: unknown[] }) { return this.events ?? [] },
      header: { cwd: '/w' },
      requestHeader: () => ({ config: { provider: 'used-p', model: 'used-m', reasoningEffort: 'high' } }),
    }
    const ctx = {
      agents: {
        get: vi.fn(() => undefined),
        create: vi.fn(async () => ({ agent: { session: parent }, dispose: vi.fn() })),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn(() => undefined) },
    }

    await createForkedAgent(ctx as never, parent as never, SessionId('session-parent'), '/w')

    expect(ctx.agents.create).toHaveBeenCalledWith(expect.objectContaining({
      agentOptions: { provider: 'used-p', model: 'used-m', reasoningEffort: 'high' },
    }))
    expect(ctx.agentDefaultModel.currentSelection).not.toHaveBeenCalled()
  })

  it('非空历史走 parent.readonlyView().fork + ctx.agents.createFromData（0.4.0 契约）', async () => {
    const forkData = { header: { id: 'forked' } }
    const fork = vi.fn(async () => forkData)
    const events = [
      { seq: 0, time: 0, type: 'turn/start' },
      { seq: 1, time: 1, type: 'turn/end' },
    ]
    const parent = {
      events,
      snapshotEvents() { return events },
      readonlyView: () => ({ fork }),
      header: { cwd: '/w' },
      requestHeader: () => ({ config: { provider: 'used-p', model: 'used-m' } }),
    }
    const ctx = {
      agents: {
        get: vi.fn(() => undefined),
        create: vi.fn(),
        createFromData: vi.fn(async () => ({ agent: { session: parent }, dispose: vi.fn() })),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn(() => undefined) },
    }

    const { childId } = await createForkedAgent(ctx as never, parent as never, SessionId('session-parent'), '/w')

    expect(ctx.agents.create).not.toHaveBeenCalled()
    expect(fork).toHaveBeenCalledWith(childId, {
      at: 1,
      meta: { cwd: '/w', parentSession: SessionId('session-parent') },
    })
    expect(ctx.agents.createFromData).toHaveBeenCalledWith(
      forkData,
      expect.objectContaining({
        agentOptions: { provider: 'used-p', model: 'used-m' },
      }),
    )
  })
})

describe('createRewoundAgent', () => {
  it('cutSeq >= 0 走 readonlyView().fork + createFromData，meta 带 origin: rewind', async () => {
    const forkData = { header: { id: 'rewound' } }
    const fork = vi.fn(async () => forkData)
    const events = [
      { seq: 0, time: 0, type: 'turn/start' },
      { seq: 1, time: 1, type: 'user/message' },
      { seq: 2, time: 2, type: 'turn/end' },
      { seq: 3, time: 3, type: 'turn/start' },
      { seq: 4, time: 4, type: 'user/message' },
      { seq: 5, time: 5, type: 'turn/end' },
    ]
    const parent = {
      events,
      snapshotEvents() { return events },
      readonlyView: () => ({ fork }),
      header: { cwd: '/w' },
      requestHeader: () => ({ config: { provider: 'used-p', model: 'used-m' } }),
    }
    const ctx = {
      agents: {
        get: vi.fn(() => undefined),
        create: vi.fn(),
        createFromData: vi.fn(async () => ({ agent: { session: parent }, dispose: vi.fn() })),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn(() => undefined) },
    }

    const { childId } = await createRewoundAgent(ctx as never, parent as never, SessionId('session-parent'), 2, '/w')

    expect(ctx.agents.create).not.toHaveBeenCalled()
    expect(fork).toHaveBeenCalledWith(childId, {
      at: 2,
      meta: { cwd: '/w', parentSession: SessionId('session-parent'), origin: 'rewind' },
    })
    expect(ctx.agents.createFromData).toHaveBeenCalledWith(
      forkData,
      expect.objectContaining({
        agentOptions: { provider: 'used-p', model: 'used-m' },
      }),
    )
  })

  it('cutSeq === -1 走 agents.create 建空白子会话，保留 origin: rewind 与父血缘', async () => {
    const parent = {
      events: [{ seq: 0, time: 0, type: 'turn/start' }],
      snapshotEvents() { return this.events },
      header: { cwd: '/w' },
      requestHeader: () => ({ config: { provider: 'used-p', model: 'used-m' } }),
    }
    const ctx = {
      agents: {
        get: vi.fn(() => undefined),
        create: vi.fn(async () => ({ agent: { session: parent }, dispose: vi.fn() })),
        createFromData: vi.fn(),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn(() => undefined) },
    }

    const { childId } = await createRewoundAgent(ctx as never, parent as never, SessionId('session-parent'), -1, '/w')

    expect(ctx.agents.createFromData).not.toHaveBeenCalled()
    expect(ctx.agents.create).toHaveBeenCalledWith(expect.objectContaining({
      sessionId: childId,
      meta: { cwd: '/w', parentSession: SessionId('session-parent'), origin: 'rewind' },
    }))
  })

  it('cutSeq 不存在于日志中时响亮失败', async () => {
    const parent = {
      events: [{ seq: 0, time: 0, type: 'turn/start' }],
      snapshotEvents() { return this.events },
      header: { cwd: '/w' },
      requestHeader: () => undefined,
    }
    const ctx = {
      agents: { get: vi.fn(() => undefined), create: vi.fn(), createFromData: vi.fn() },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn(() => undefined) },
    }
    await expect(
      createRewoundAgent(ctx as never, parent as never, SessionId('session-parent'), 42, '/w'),
    ).rejects.toThrow('找不到回退切点 seq 42')
  })

  it('无 readonlyView().fork 回退到 sessionData.create 时经 buildForkSeed 闭合回合中切点', async () => {
    const events = [
      { seq: 0, time: 10, type: 'turn/start', data: { turn: 1 } },
      { seq: 1, time: 11, type: 'user/message', data: { id: 'm1', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'first' }] } },
      { seq: 2, time: 12, type: 'user/message', data: { id: 'm2', role: 'user', source: { kind: 'user' }, content: [{ type: 'text', text: 'steer' }] } },
      { seq: 3, time: 13, type: 'turn/end', data: { turn: 1, reason: { kind: 'completed' } } },
    ]
    const parent = {
      events,
      snapshotEvents() { return events },
      header: { cwd: '/w' },
      requestHeader: () => undefined,
    }
    const createdData = { header: { id: 'fallback' } }
    const sessionDataCreate = vi.fn(async (
      _id: unknown,
      _meta: unknown,
      _opts: { seed: Array<{ type: string }>; inheritedEventCount: number },
    ) => createdData)
    const ctx = {
      agents: {
        get: vi.fn(() => undefined),
        create: vi.fn(),
        createFromData: vi.fn(async () => ({ agent: { session: parent }, dispose: vi.fn() })),
      },
      agentDefaultModel: { currentSelection: vi.fn(() => ({ provider: 'default-p', model: 'default-m' })) },
      reflect: { get: vi.fn((name: string) => name === 'sessionData' ? { create: sessionDataCreate } : undefined) },
    }

    await createRewoundAgent(ctx as never, parent as never, SessionId('session-parent'), 1, '/w')

    expect(sessionDataCreate).toHaveBeenCalledTimes(1)
    const opts = sessionDataCreate.mock.calls[0]?.[2]
    expect(opts?.inheritedEventCount).toBe(2)
    expect(opts?.seed.map(e => e.type)).toEqual(['turn/start', 'user/message', 'session/end-seed', 'turn/end'])
  })
})

describe('discardRewoundAgent', () => {
  it('释放 handle 后若持久化支持 delete 则 reserveDeletion + delete 清理孤儿会话', async () => {
    const dispose = vi.fn(async () => {})
    const del = vi.fn(async () => {})
    const release = vi.fn(async () => {})
    const reserveDeletion = vi.fn(async () => ({ delete: del, release }))
    const ctx = {
      reflect: {
        get: vi.fn((name: string) => name === 'sessionPersistence' ? {
          capabilities: () => ({ delete: true }),
          reserveDeletion,
        } : undefined),
      },
    }
    const childId = SessionId('session-orphan')
    await discardRewoundAgent(ctx as never, { childId, handle: { dispose } as never })
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(reserveDeletion).toHaveBeenCalledWith(childId)
    expect(del).toHaveBeenCalledTimes(1)
    expect(release).not.toHaveBeenCalled()
  })
})
