/**
 * `chunkRows` 单测：commitRows 分块重放的切片边界。
 *
 * 为什么单独测这个纯函数：分块重放只能经 mountSession / rerenderHistory 两条
 * 重装配路径触发（需完整 TUI + transcript + 引擎），而切片 off-by-one 恰恰是
 * 最容易被首尾断言漏掉的缺陷——首行与末行都在，只有边界那一行消失。
 * 抽成纯函数后，边界可以逐条钉死，不需要任何装配。
 */
import { describe, expect, it } from 'vitest'
import { chunkRows } from '../src/ui/row-chunk.js'

describe('chunkRows（commitRows 分块重放的行切片）', () => {
  it('空输入 → 空数组（不产生空块）', () => {
    expect(chunkRows([], 100)).toEqual([])
  })

  it('不足一块 → 单块，内容与顺序保持', () => {
    expect(chunkRows([1, 2, 3], 100)).toEqual([[1, 2, 3]])
  })

  it('恰好整数块 → 不留尾空块', () => {
    expect(chunkRows([1, 2, 3, 4], 4)).toEqual([[1, 2, 3, 4]])
  })

  it('一块 + 1 行 → 两块，边界行归第二块（off-by-one 回归锚）', () => {
    expect(chunkRows([1, 2, 3, 4, 5], 4)).toEqual([[1, 2, 3, 4], [5]])
  })

  it('多块整除 → 每块等长且拼回与原序一致', () => {
    const rows = Array.from({ length: 9 }, (_, i) => i)
    const chunks = chunkRows(rows, 3)
    expect(chunks.map(c => c.length)).toEqual([3, 3, 3])
    expect(chunks.flat()).toEqual(rows)
  })

  it('size 为 0 或负数 → 视为不限制（单块），不退化成死循环', () => {
    expect(chunkRows([1, 2], 0)).toEqual([[1, 2]])
    expect(chunkRows([1, 2], -5)).toEqual([[1, 2]])
  })
})
