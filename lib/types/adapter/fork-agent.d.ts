/**
 * 用户面 /fork /branch、/rewind 与 /btw 共用的子会话铸造：
 * 0.4.0 起 ctx.agents.create() 仅用于空会话；带历史前缀的分叉/回退走
 * parent.readonlyView().fork()（无 view 时回退 sessionData.create）+ ctx.agents.createFromData()。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/adapter/fork-agent
 */
import type { Context } from '@deepseek-ai/cordis';
import { SessionId, type Session, type SessionEvent, type SessionOrigin } from '@deepseek-ai/dsh-session';
import { type AgentHandle } from '@deepseek-ai/dsh-agent';
type StartOpts = NonNullable<Parameters<Context['agents']['createFromData']>[1]>;
export interface ForkedAgent {
    childId: SessionId;
    handle: AgentHandle;
}
export interface ForkAgentMeta {
    readonly cwd: string;
    readonly parentSession: SessionId;
    readonly origin?: SessionOrigin;
}
export interface StartForkedAgentInput {
    readonly ctx: Context;
    readonly parent: Session;
    readonly childId: SessionId;
    readonly seed: readonly SessionEvent[];
    readonly meta: ForkAgentMeta;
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
export declare function createRewoundAgent(ctx: Context, parent: Session, parentSessionId: SessionId, cutSeq: number, fallbackCwd: string): Promise<ForkedAgent>;
/**
 * 丢弃一个尚未切换挂载的 rewind 子会话：先释放 live handle，若持久化后端支持
 * delete，则尽力通过 `reserveDeletion` 删除已落盘的子会话，避免失败路径留下孤儿条目。
 * 清理异常一律吞并，不掩盖触发回滚的原始错误。
 */
export declare function discardRewoundAgent(ctx: Context, rewound: ForkedAgent): Promise<void>;
export {};
