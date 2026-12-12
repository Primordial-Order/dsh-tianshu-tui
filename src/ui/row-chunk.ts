/**
 * 渲染行的定长切片（`commitRows` 分块重放用）。
 *
 * 抽成纯函数的原因：分块重放只能经 `mountSession`（会话挂载）或
 * `rerenderHistory`（主题重绘）触发，两条路都要完整 TUI 装配；而切片边界的
 * off-by-one 恰恰是首尾断言抓不到的缺陷——首行与末行都在，只有边界那一行
 * 消失。纯函数让边界可以逐条钉死，不需要任何装配。
 *
 * @module @huiliyi37/dsh-tianshu-tui/ui/row-chunk
 */

/**
 * 把行按 `size` 切块，保持原顺序。
 *
 * `size` 非有限数或非正数时视为不限制（整块返回）：调用方的常量若被误配成
 * 0/负数，宁可退化成「一次性提交」，也不要死循环或丢行。
 *
 * @param rows - 待切分的行（不修改入参）。
 * @param size - 单块上限行数。
 * @returns 按序切分的块；空输入返回空数组（不产生空块）。
 */
export function chunkRows<T>(rows: readonly T[], size: number): T[][] {
  if (rows.length === 0) return []
  // 小数步进会让 slice 索引漂移，先取整再判退化。
  const step = Number.isFinite(size) ? Math.floor(size) : 0
  if (step <= 0) return [rows.slice()]
  const chunks: T[][] = []
  for (let i = 0; i < rows.length; i += step) {
    chunks.push(rows.slice(i, i + step))
  }
  return chunks
}
