import { type RivetTheme } from '../theme.js';
/** formatInputFrame 的渲染输入。 */
export interface FormatInputFrameInput {
    /** 终端列数（轨线外宽 = columns）。 */
    columns: number;
    /** 输入行文本（含 ❯ 前缀/█ 光标/ANSI）。 */
    lines: readonly string[];
    /** 光标行在 lines 中的下标（硬件光标驻停行）。 */
    caretLine: number;
    /** 光标列（█ 左侧 cell 数，含 ❯ 前缀；本函数不修正——无左边线）。 */
    caretCol: number;
    /** 框线字符集名（thin/thick/dots/kimi/ascii；缺省 thin）。 */
    separator?: string;
    /** plan 模式已生效（渲染 plan 色与顶轨胶囊）。 */
    planActive?: boolean;
    /** plan 切换待请求边界落地（plan 色，优先于 planActive）。 */
    planPending?: boolean;
    /** always-approve 生效（渲染 auto 色与顶轨胶囊）。 */
    alwaysApprove?: boolean;
    /** 强制 ASCII 模式徽标降级。 */
    ascii?: boolean;
    /** 只在空草稿且允许发送时提供，补全和用户文字不被覆盖。 */
    placeholder?: 'send' | 'queue';
}
/** formatInputFrame 的渲染结果（轨线 + 输入行 + 修正后的硬件光标行）。 */
export interface FormatInputFrameOutput {
    lines: string[];
    caretLine: number;
    caretCol: number;
}
export declare function inputInset(columns: number, theme: RivetTheme): number;
/**
 * 渲染输入轨：顶轨（非默认模式嵌胶囊）+ 输入行（无左右竖线）+ 底轨。
 */
export declare function formatInputFrame(input: FormatInputFrameInput, theme: RivetTheme): FormatInputFrameOutput;
