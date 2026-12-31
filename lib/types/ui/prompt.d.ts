import { type InputLine } from '../engine/input-line.js';
import type { LiveRegionLine } from '../engine/live-engine.js';
import { type FormatFooterInfoInput } from '../format/prompt-footer.js';
import type { RivetTheme } from '../theme.js';
interface PromptInput extends FormatFooterInfoInput {
    input: InputLine;
    rows: number;
    blocked: boolean;
    running: boolean;
    apiReady: boolean;
    gitDirty: number;
}
export declare function renderPrompt(state: PromptInput, theme: RivetTheme): LiveRegionLine[];
export {};
