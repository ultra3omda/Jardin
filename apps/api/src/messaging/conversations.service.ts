import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { Prisma } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { PrismaService } from '../common/prisma/prisma.service';
import { pageOf, type PageQueryDto } from '../student-health/shared/list-page';
import { reachableBy } from './contacts.service';
import type {
  ConversationResponseDto,
  CreateConversationDto,
  ListConversationsResponseDto,
  MessagePreview,
} from './dto/messaging.dto';

const RECIPIENT_NOT_FOUND = {
  code: 'RECIPIENT_NOT_FOUND',
  message: 'Vous ne pouvez pas écrire à cette personne.',
};
const CONVERSATION_NOT_FOUND = {
  code: 'CONVERSATION_NOT_FOUND',
  message: "Cette conversation n'existe pas.",
};

const WITH_PARTICIPANTS = {
  participants: {
    select: {
      user: {
        select: { id: true, firstName: true, lastName: true, role: true, deletedAt: true },
      },
    },
  },
} satisfies Prisma.ConversationInclude;

type Conversation = Prisma.ConversationGetPayload<{ include: typeof WITH_PARTICIPANTS }>;

/**
 * Conversations between two people of a school: opening one, listing one's own.
 * What is written in them is in `MessagingService`.
 */
@Injectable()
export class ConversationsService {
  constructor(private readonly prisma: PrismaService) {}

  /** A new conversation, or the one that these two people already have. */
  async open(
    { recipientUserId }: CreateConversationDto,
    user: AuthenticatedUser,
  ): Promise<ConversationResponseDto> {
    const tenantId = schoolOf(user);
    if (recipientUserId === user.id) {
      throw new BadRequestException({ code: 'CANNOT_MESSAGE_SELF' });
    }
    const conversation = await this.prisma.$transaction(async (tx) => {
      // Both may write at the same moment: the second one finds what the first has opened.
      const turn = `conversation: ${[user.id, recipientUserId].sort().join(' ')}`;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${turn}, 0))`;

      // Looked up first: a family may go on with whoever wrote to it.
      const existing = await tx.conversation.findFirst({
        where: {
          tenantId,
          AND: [user.id, recipientUserId].map((userId) => ({ participants: { some: { userId } } })),
        },
        include: WITH_PARTICIPANTS,
        orderBy: { updatedAt: 'desc' },
      });
      if (existing) return existing;

      const recipient = await tx.user.findFirst({
        where: { ...reachableBy(user), id: recipientUserId },
        select: { id: true },
      });
      if (!recipient) throw new NotFoundException(RECIPIENT_NOT_FOUND);
      return tx.conversation.create({
        data: {
          id: createId(),
          tenantId,
          participants: { create: [{ userId: user.id }, { userId: recipientUserId }] },
        },
        include: WITH_PARTICIPANTS,
      });
    });
    const [opened] = await this.withMessages([conversation], user);
    return opened!;
  }

  /** The conversations of a person, the latest exchange first. */
  async list(query: PageQueryDto, user: AuthenticatedUser): Promise<ListConversationsResponseDto> {
    const where = { tenantId: schoolOf(user), participants: { some: { userId: user.id } } };
    const { page, pageSize, skip } = pageOf(query);
    const [conversations, total] = await Promise.all([
      this.prisma.conversation.findMany({
        where,
        include: WITH_PARTICIPANTS,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: pageSize,
      }),
      this.prisma.conversation.count({ where }),
    ]);
    return { items: await this.withMessages(conversations, user), total, page, pageSize };
  }

  async get(id: string, user: AuthenticatedUser): Promise<ConversationResponseDto> {
    const [found] = await this.withMessages([await this.findOrThrow(id, user)], user);
    return found!;
  }

  /** The conversation, for one of its two participants only. */
  async findOrThrow(id: string, user: AuthenticatedUser): Promise<Conversation> {
    const conversation = await this.prisma.conversation.findFirst({
      where: { id, tenantId: schoolOf(user) },
      include: WITH_PARTICIPANTS,
    });
    if (!conversation) throw new NotFoundException(CONVERSATION_NOT_FOUND);
    if (!conversation.participants.some((participant) => participant.user.id === user.id)) {
      throw new ForbiddenException({ code: 'NOT_A_PARTICIPANT' });
    }
    return conversation;
  }

  /** Two queries, whatever the number of conversations and the length of their exchanges. */
  private async withMessages(
    conversations: Conversation[],
    user: AuthenticatedUser,
  ): Promise<ConversationResponseDto[]> {
    const tenantId = schoolOf(user);
    const ids = conversations.map(({ id }) => id);
    const [lastMessages, unread] = await Promise.all([
      this.lastMessages(tenantId, ids),
      this.prisma.message.groupBy({
        by: ['conversationId'],
        where: { tenantId, conversationId: { in: ids }, senderId: { not: user.id }, readAt: null },
        _count: true,
      }),
    ]);
    const lastOf = new Map(
      lastMessages.map(({ conversationId, ...message }) => [conversationId, message]),
    );
    const unreadOf = new Map(unread.map((row) => [row.conversationId, row._count]));

    return conversations.map(({ id, createdAt, updatedAt, participants }) => ({
      id,
      createdAt,
      updatedAt,
      participants: participants.map(({ user: { id: userId, deletedAt, ...person } }) => ({
        userId,
        ...person,
        active: deletedAt === null,
      })),
      lastMessage: lastOf.get(id),
      unreadCount: unreadOf.get(id) ?? 0,
    }));
  }

  /** Prisma would read every message of these conversations, to keep one of each. */
  private lastMessages(
    tenantId: string,
    conversationIds: string[],
  ): Promise<Array<MessagePreview & { conversationId: string }>> {
    return this.prisma.$queryRaw`
      SELECT last.* FROM unnest(${conversationIds}::text[]) AS listed("id")
      CROSS JOIN LATERAL (
        SELECT "conversationId", "id", "body", "senderId", "createdAt" FROM "messages"
        WHERE "conversationId" = listed."id" AND "tenantId" = ${tenantId}
        ORDER BY "createdAt" DESC, "id" DESC
        LIMIT 1
      ) AS last`;
  }
}

function schoolOf({ tenantId }: AuthenticatedUser): string {
  if (!tenantId) throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
  return tenantId;
}
