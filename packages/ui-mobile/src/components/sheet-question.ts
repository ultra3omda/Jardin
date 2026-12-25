import { createContext, type ReactNode } from 'react';

/** What a sheet offers to whatever it contains. */

/**
 * Lets a question be drawn above the sheet that asks it, in the same window. An iPhone cannot
 * close two windows at once: the one below would stay on the screen, dead.
 */
export const SheetQuestion = createContext<((question: ReactNode) => void) | null>(null);

/** Tells the sheet that something was typed or chosen in it: from then on there is something to lose. */
export const SheetTyping = createContext<(() => void) | null>(null);
