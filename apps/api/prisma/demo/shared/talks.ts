/** The conversations and the announcements of the last days. */
import type { AnnouncementAudience } from '@prisma/client';

import { instantAt } from '../demo-clock';
import type { DemoSchool } from '../demo-school';
import type { RowOf, SchoolRows } from '../school-rows';

export interface TalkPlan {
  key: string;
  /** The accounts of the two people. */
  between: readonly [string, string];
  /** In the order they were written; the last one still waits for its reader. */
  messages: { from: string; daysAgo: number; at: string; body: string }[];
}

/** What the office and the director write to each other, in both schools. */
export const OFFICE_TALK: TalkPlan = {
  key: 'office',
  between: ['staff', 'admin'],
  messages: [
    {
      from: 'admin',
      daysAgo: 6,
      at: '09:30',
      body: 'Bonjour, pouvez-vous vérifier les trousses de secours aujourd’hui ?',
    },
    {
      from: 'staff',
      daysAgo: 6,
      at: '15:20',
      body: 'C’est fait. Il manque des pansements et du sérum physiologique, je les ajoute à la commande.',
    },
    { from: 'admin', daysAgo: 6, at: '15:40', body: 'Parfait, merci.' },
    {
      from: 'staff',
      daysAgo: 1,
      at: '11:05',
      body: 'Les fournitures sont arrivées. Je les ai payées avec la caisse, la facture est dans le classeur.',
    },
    {
      from: 'admin',
      daysAgo: 1,
      at: '15:30',
      body: 'Merci. Pensez à compter la caisse avant de la clôturer.',
    },
  ],
};

const READ_AFTER_MINUTES = 12;
const MINUTE_MS = 60_000;

export function talkRows(school: DemoSchool, plans: TalkPlan[]): SchoolRows {
  const talks = plans.map((plan) => ({
    id: school.rowId('talk', plan.key),
    plan,
    messages: messagesOf(school, plan),
  }));
  return {
    Conversation: talks.map(({ id, messages }) => ({
      id,
      createdAt: messages[0].createdAt,
      updatedAt: messages[messages.length - 1].createdAt,
    })),
    ConversationParticipant: talks.flatMap(({ id, plan, messages }) =>
      plan.between.map((key) => ({
        conversationId: id,
        userId: school.accountId(key),
        joinedAt: messages[0].createdAt,
        lastReadAt: lastReadBy(school.accountId(key), messages),
      })),
    ),
    Message: talks.flatMap(({ messages }) => messages),
  };
}

type WrittenMessage = RowOf<'Message'> & { createdAt: Date; readAt: Date | null };

function messagesOf(school: DemoSchool, { key, messages }: TalkPlan): WrittenMessage[] {
  return messages.map(({ from, daysAgo, at, body }, i) => {
    const createdAt = instantAt(school.clock.pastDays[daysAgo - 1], at);
    const isLast = i === messages.length - 1;
    return {
      id: school.rowId('message', key, i),
      conversationId: school.rowId('talk', key),
      senderId: school.accountId(from),
      body,
      createdAt,
      readAt: isLast ? null : new Date(createdAt.getTime() + READ_AFTER_MINUTES * MINUTE_MS),
    };
  });
}

/** When somebody last wrote or read a word of the conversation. */
function lastReadBy(userId: string, messages: WrittenMessage[]): Date | null {
  const seen = messages.map(({ senderId, createdAt, readAt }) =>
    senderId === userId ? createdAt : readAt,
  );
  return seen.filter((at) => at !== null).at(-1) ?? null;
}

export interface AnnouncementPlan {
  key: string;
  audience: AnnouncementAudience;
  daysAgo: number;
  title: string;
  body: string;
}

/** What both schools write to everybody or to the office. */
export const OFFICE_ANNOUNCEMENTS: AnnouncementPlan[] = [
  {
    key: 'inventory',
    audience: 'STAFF',
    daysAgo: 3,
    title: 'Inventaire de la réserve',
    body: 'Nous comptons ensemble le matériel de la réserve cette semaine. Notez au passage ce qui est à remplacer.',
  },
  {
    key: 'lost',
    audience: 'ALL',
    daysAgo: 8,
    title: 'Objets trouvés',
    body: 'Trois vestes, une gourde et deux bonnets attendent leur propriétaire à l’accueil. Pensez à écrire le nom des enfants sur leurs affaires.',
  },
];

const PUBLISHED_AT = '17:00';

export function announcementRows(school: DemoSchool, plans: AnnouncementPlan[]): SchoolRows {
  return {
    Announcement: plans.map(({ key, daysAgo, ...text }) => {
      const publishAt = instantAt(school.clock.pastDays[daysAgo - 1], PUBLISHED_AT);
      return {
        id: school.rowId('announcement', key),
        ...text,
        authorId: school.accountId('admin'),
        publishAt,
        createdAt: publishAt,
      };
    }),
  };
}
