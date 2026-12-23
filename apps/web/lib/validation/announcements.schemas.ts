import { z } from 'zod';

const MAX_TITLE_LENGTH = 200;
const MAX_BODY_LENGTH = 10_000;

export const announcementSchema = z
  .object({
    title: z
      .string()
      .trim()
      .min(1, 'Titre requis')
      .max(MAX_TITLE_LENGTH, `${MAX_TITLE_LENGTH} caractères au plus`),
    body: z.string().trim().min(1, 'Message requis').max(MAX_BODY_LENGTH, 'Message trop long'),
    audience: z.enum(['ALL', 'PARENTS', 'TEACHERS', 'STAFF']),
    kind: z.enum(['NEWS', 'CIRCULAIRE']),
    /** Empty without a document. */
    attachmentUrl: z.string(),
    /** `YYYY-MM-DDTHH:mm`, at the school; empty for now. */
    publishAt: z.string(),
  })
  .refine(({ kind, attachmentUrl }) => kind === 'NEWS' || attachmentUrl !== '', {
    path: ['attachmentUrl'],
    message: 'Joignez le document PDF de la circulaire.',
  });

export type AnnouncementValues = z.infer<typeof announcementSchema>;
