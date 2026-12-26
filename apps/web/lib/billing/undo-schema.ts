import { z } from 'zod';

/** As long as the API accepts. */
export const LONGEST_REASON = 300;

/** Why something that was recorded is taken back: it stays in the activity log. */
export const undoSchema = z.object({
  reason: z.string().trim().min(1).max(LONGEST_REASON),
});

export type UndoValues = z.infer<typeof undoSchema>;
