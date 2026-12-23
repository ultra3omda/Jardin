import type { Contact, Conversation, Participant } from '@/lib/api/messaging';
import type { SchoolTerms } from '@/lib/school/use-school-terms';

const PREVIEW_MAX = 80;

export function otherParticipant(c: Conversation, currentUserId: string) {
  return c.participants.find((p) => p.userId !== currentUserId);
}

export function fullName({ firstName, lastName }: Pick<Participant, 'firstName' | 'lastName'>) {
  return `${firstName} ${lastName}`.trim();
}

/** What somebody does in the school, in its words. */
export function roleName(
  { role }: Pick<Participant, 'role'>,
  { teacher }: Pick<SchoolTerms, 'teacher'>,
): string {
  if (role === 'PARENT') return 'Parent';
  if (role === 'TEACHER') return teacher;
  return role === 'STAFF' ? 'Personnel' : 'Direction';
}

/** What tells namesakes apart: "Parent de Lina Ben Ali", "Enseignant, CP-A", "Direction". */
export function describeContact(contact: Contact, terms: Pick<SchoolTerms, 'teacher'>): string {
  const role = roleName(contact, terms);
  if (contact.about.length === 0) return role;
  return `${role}${contact.role === 'PARENT' ? ' de ' : ', '}${contact.about.join(', ')}`;
}

/** Aperçu une ligne du dernier message ("Vous : …", tronqué à 80). */
export function formatConversationPreview(c: Conversation, currentUserId: string): string {
  if (!c.lastMessage) return 'Conversation ouverte. Aucun message encore.';
  const prefix = c.lastMessage.senderId === currentUserId ? 'Vous : ' : '';
  const body =
    c.lastMessage.body.length > PREVIEW_MAX
      ? `${c.lastMessage.body.slice(0, PREVIEW_MAX - 3)}…`
      : c.lastMessage.body;
  return `${prefix}${body}`;
}
