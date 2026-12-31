import type { LiveRegionLine } from '../engine/live-engine.js';
import { type WelcomeEnvCheck } from '../format/welcome.js';
import type { RivetTheme } from '../theme.js';
export declare class StarViewport {
    private readonly header;
    private readonly measure;
    private committed;
    private cached?;
    private showWelcome;
    constructor(header: (width: number) => string[], measure: (line: string) => number);
    reset(): void;
    /** 只计算当前可见屏所需的行数。输出在首条前加顶栏，不污染 pager 原文。 */
    commit(text: string, width: number, rows: number): string;
    frame(lines: LiveRegionLine[], chromeStart: number, width: number, rows: number, env: WelcomeEnvCheck, theme: RivetTheme): LiveRegionLine[];
}
