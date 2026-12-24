import type { Conversation, MessagePreview, Participant } from '@/lib/api/messaging';
import type { TextsOf } from '@/lib/i18n/texts-of';

const PREVIEW_MAX = 80;

export function otherParticipant(c: Conversation, currentUserId: string) {
  return c.participants.find((p) => p.userId !== currentUserId);
}

export function fullName({ firstName, lastName }: Pick<Participant, 'firstName' | 'lastName'>) {
  return `${firstName} ${lastName}`.trim();
}

/** What somebody does in the school, in its words: with `useSchoolTexts('fields')`. */
export function roleName({ role }: Pick<Participant, 'role'>, t: TextsOf<'fields'>): string {
  const isNamed = role === 'PARENT' || role === 'TEACHER' || role === 'STAFF';
  return t(`roles.${isNamed ? role : 'SCHOOL_ADMIN'}`);
}

/** The beginning of the last message, for a list. */
export function previewOf({ body }: MessagePreview): string {
  return body.length > PREVIEW_MAX ? `${body.slice(0, PREVIEW_MAX - 3)}…` : body;
}
