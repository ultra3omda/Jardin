import type { Prisma } from '@prisma/client';

/**
 * Whoever can open Klasso. An account is closed when its owner leaves; somebody the school employs
 * may also have been written down without ever being given access, a cleaner or a guard: neither
 * signs in, nor is written to.
 */
export const OPEN_ACCOUNT = { deletedAt: null, hasAccess: true } satisfies Prisma.UserWhereInput;
