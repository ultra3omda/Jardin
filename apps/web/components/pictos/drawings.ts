import { DRAWN_DOMAINS } from './drawn-domains';
import { DRAWN_SUBJECTS } from './drawn-subjects';

/**
 * The signs of Klasso, drawn for it: one for each subject of a school, in full colours, on a square
 * of 32. Each is a list of shapes, the ones behind first: its colour among the `picto` ones, its
 * outline, and a width when it is a stroke rather than a filled shape.
 *
 * They say what a page or a figure is about. What is pressed (close, search, more) keeps the thin
 * signs of Lucide (ADR 0024).
 */
export const DRAWINGS = { ...DRAWN_DOMAINS, ...DRAWN_SUBJECTS };

export type PictoName = keyof typeof DRAWINGS;
