/**
 * `request/header` 日志折叠（本地重建）。
 *
 * 0.3.0 宿主从 `dsh-session` 移除了 request-header 子模块（`canonicalHeader` /
 * `foldRequestHeader` / `headerEquals`），但 `request/header` 事件的语义没变：
 * 日志里最新一份规范化快照就是那次请求构建时的 {@link EpochHeader}。展示层只需
 * 「最近一次请求的实际工具面」，因此按上游原实现重建折叠，并保持同一条规范化
 * 规则——空工具列表折成缺省字段，避免把「无工具请求」和「尚无快照」混为一谈。
 *
 * 只重建展示层实际用到的两个纯函数；`headerEquals` 属请求循环的去重逻辑
 * （宿主侧），展示层不消费，故不复制。
 *
 * @module @deepseek-ai/dsh-tianshu-tui/adapter/request-header
 */

import type { EpochHeader, SessionEvent } from '@deepseek-ai/dsh-session'

/**
 * 规范化一份 header：空工具列表折成缺省字段，与请求构建时的表示一致。
 * @param header - 待规范化的快照（不修改入参）。
 * @returns 规范化后的 header。
 */
export function canonicalHeader(header: EpochHeader): EpochHeader {
  const adapterDefaults = header.adapterDefaults
  const keepDefaults = adapterDefaults?.reasoningEffort === true || adapterDefaults?.maxTokens === true
  return {
    config: header.config,
    ...(keepDefaults ? { adapterDefaults } : {}),
    ...(header.tools !== undefined && header.tools.length > 0 ? { tools: header.tools } : {}),
  }
}

/**
 * 折叠日志里的 `request/header` 事件，取最后一份规范化快照。
 * 非 header 事件跳过；尚未发过请求时返回 `from`。
 * @param events - 会话事件日志（log 顺序）。
 * @param from - 继续折叠的起点快照（可选）。
 * @returns 最新 header，或 undefined（日志中无快照且未给起点）。
 */
export function foldRequestHeader(
  events: readonly SessionEvent[],
  from?: EpochHeader,
): EpochHeader | undefined {
  let state = from
  for (const event of events) {
    if (event.type === 'request/header') state = canonicalHeader(event.data.header)
  }
  return state
}
