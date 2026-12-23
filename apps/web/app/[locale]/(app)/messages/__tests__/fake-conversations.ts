import type { Conversation, Message, Participant } from '@/lib/api/messaging';

/** The person signed in, in the tests of the messages. */
export const ME = 'user-TEACHER';

const TEACHER: Participant = {
  userId: ME,
  firstName: 'Test',
  lastName: 'TEACHER',
  role: 'TEACHER',
  active: true,
};

export const NADIA: Participant = {
  userId: 'nadia',
  firstName: 'Nadia',
  lastName: 'Ben Ali',
  role: 'PARENT',
  active: true,
};

export function message(id: string, senderId: string, body: string, createdAt: string): Message {
  return { id, conversationId: 'c1', senderId, body, createdAt, readAt: null };
}

/** A conversation between the teacher signed in and somebody else. */
export function conversationWith(
  other: Partial<Participant> = {},
  data: Partial<Conversation> = {},
): Conversation {
  return {
    id: 'c1',
    createdAt: '2026-12-01T08:00:00.000Z',
    updatedAt: '2026-12-01T08:00:00.000Z',
    participants: [TEACHER, { ...NADIA, ...other }],
    unreadCount: 0,
    ...data,
  };
}
