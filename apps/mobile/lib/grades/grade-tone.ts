import { statusColors } from '@klasso/ui-mobile';

/**
 * A mark out of 20 is written in ink (MASTER.md § 4.3): this file no longer gives a colour to an
 * average. It keeps the two colours of a sentence that says « done » or « refused », for the
 * screens that are not converted yet; a converted screen writes `tone="positive"` or
 * `tone="negative"` on its text.
 */
export const SUCCESS_TEXT = statusColors.positive.fg;
export const PROBLEM_TEXT = statusColors.negative.fg;
