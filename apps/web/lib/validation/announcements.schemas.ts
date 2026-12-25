import { z } from 'zod';

import { ANNOUNCEMENT_AUDIENCES } from '@/lib/api/announcements';

import { say } from './say';

const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 10_000;

export const announcementSchema = z
  .object({
    title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
    body: z.string().trim().min(1).max(MAX_BODY_LENGTH),
    audience: z.enum(ANNOUNCEMENT_AUDIENCES),
    kind: z.enum(['NEWS', 'CIRCULAIRE']),
    /** Empty without a document. */
    attachmentUrl: z.string(),
    /** `YYYY-MM-DDTHH:mm`, at the school; empty for now. */
    publishAt: z.string(),
  })
  .refine(({ kind, attachmentUrl }) => kind === 'NEWS' || attachmentUrl !== '', {
    path: ['attachmentUrl'],
    ...say('attach'),
  });

export type AnnouncementValues = z.infer<typeof announcementSchema>;
