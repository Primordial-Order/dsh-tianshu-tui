/**
 * 用户面 /fork /branch 与 /btw 共用的子会话铸造：
 * 0.4.0 起 ctx.agents.create() 仅用于空会话；带历史前缀的分叉走
 * parent.readonlyView().fork()（无 view 时回退 sessionData.create）+ ctx.agents.createFromData()。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/adapter/fork-agent
 */
import type { Context } from '@deepseek-ai/cordis';
import { SessionId, type Session, type SessionEvent } from '@deepseek-ai/dsh-session';
import { type AgentHandle } from '@deepseek-ai/dsh-agent';
type StartOpts = NonNullable<Parameters<Context['agents']['createFromData']>[1]>;
export interface ForkedAgent {
    childId: SessionId;
    handle: AgentHandle;
}
export interface StartForkedAgentInput {
    readonly ctx: Context;
    readonly parent: Session;
    readonly childId: SessionId;
    readonly seed: readonly SessionEvent[];
    readonly meta: {
        readonly cwd: string;
        readonly parentSession: SessionId;
    };
    readonly agentOptions: StartOpts['agentOptions'];
    readonly setup: NonNullable<StartOpts['setup']>;
}
/**
 * 按 0.4.0 契约启动空子会话或带历史分叉子会话。
 */
export declare function startForkedOrEmptyAgent(input: StartForkedAgentInput): Promise<AgentHandle>;
/**
 * 从父会话铸一个带历史的 child agent（create 失败不改父会话）。
 * @param ctx - 提供 agents.create / createFromData / agentDefaultModel。
 * @param parent - 源 live 会话。
 * @param parentSessionId - 血缘 id（当前活跃会话，不一定等于 parent.id）。
 * @param fallbackCwd - header.cwd 缺失时的工作区。
 */
export declare function createForkedAgent(ctx: Context, parent: Session, parentSessionId: SessionId, fallbackCwd: string): Promise<ForkedAgent>;
export {};
