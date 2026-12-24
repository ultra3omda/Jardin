import { describe, expect, it } from 'vitest';

import type { Conversation, MessagePreview } from '@/lib/api/messaging';
import { otherParticipant, previewOf } from '../conversation';

const CONVERSATION = {
  id: 'c1',
  participants: [
    { userId: 'me', firstName: 'Moi', lastName: 'X' },
    { userId: 'u2', firstName: 'Sara', lastName: 'Ben' },
  ],
} as Conversation;

const saying = (body: string) => ({ id: 'm', senderId: 'u2', body }) as MessagePreview;

describe('otherParticipant', () => {
  it('returns the participant that is not the current user', () => {
    expect(otherParticipant(CONVERSATION, 'me')?.userId).toBe('u2');
  });
});

describe('previewOf', () => {
  it('gives a short message as it is', () => {
    expect(previewOf(saying('À demain.'))).toBe('À demain.');
  });

  it('cuts a long one', () => {
    const preview = previewOf(saying('x'.repeat(100)));
    expect(preview.endsWith('…')).toBe(true);
    expect(preview).toHaveLength(78);
  });
});
