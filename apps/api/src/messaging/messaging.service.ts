import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';
import { Prisma, UserRole } from '@prisma/client';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { errorKind } from '../common/logger/error-kind';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import type {
  ContactsResponseDto,
  ConversationResponseDto,
  CreateConversationDto,
  ListConversationsResponseDto,
  ListMessagesQueryDto,
  ListMessagesResponseDto,
  MessageResponseDto,
  ParticipantSummary,
  SendMessageDto,
} from './dto/messaging.dto';
import { MessageQuota } from './message-quota';
import { MessagingGateway } from './messaging.gateway';

/** Unread messages less than this apart are one exchange, announced once. */
const SAME_EXCHANGE_MS = 60 * 60_000;

/** Families write to the teachers and the direction, never to each other. */
function rolesToWriteTo(role: UserRole): UserRole[] {
  return role === UserRole.PARENT
    ? [UserRole.TEACHER, UserRole.SCHOOL_ADMIN]
    : [UserRole.SCHOOL_ADMIN, UserRole.TEACHER, UserRole.STAFF, UserRole.PARENT];
}

/**
 * V3-B — Messaging 1:1 service.
 *
 * Invariants enforced :
 *  - Conversations strictly 2 participants of the same tenant
 *  - sender is a participant when sending a message
 *  - tenantId enforced on every query (multi-tenant isolation per CLAUDE.md)
 */
@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);
  private readonly quota = new MessageQuota();

  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly tenantContext: TenantContextService,
    private readonly live: MessagingGateway,
  ) {}

  // ───── Conversations ─────

  async createOrGetConversation(
    dto: CreateConversationDto,
    user: AuthenticatedUser,
  ): Promise<ConversationResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    if (dto.recipientUserId === user.id) {
      throw new BadRequestException({ code: 'CANNOT_MESSAGE_SELF' });
    }

    // Looked up first: a family may go on with whoever wrote to it.
    const existing = await this.prisma.conversation.findFirst({
      where: {
        tenantId: user.tenantId,
        AND: [
          { participants: { some: { userId: user.id } } },
          { participants: { some: { userId: dto.recipientUserId } } },
        ],
      },
      include: this.conversationInclude(),
    });
    if (existing) {
      return this.toConversationResponse(existing, user.id);
    }

    const recipient = await this.prisma.user.findFirst({
      where: {
        id: dto.recipientUserId,
        tenantId: user.tenantId,
        role: { in: rolesToWriteTo(user.role) },
        deletedAt: null,
      },
      select: { id: true },
    });
    if (!recipient) {
      throw new NotFoundException({ code: 'RECIPIENT_NOT_FOUND' });
    }

    const conversation = await this.prisma.conversation.create({
      data: {
        id: createId(),
        tenantId: user.tenantId,
        participants: {
          create: [{ userId: user.id }, { userId: dto.recipientUserId }],
        },
      },
      include: this.conversationInclude(),
    });
    return this.toConversationResponse(conversation, user.id);
  }

  async listConversations(user: AuthenticatedUser): Promise<ListConversationsResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const conversations = await this.prisma.conversation.findMany({
      where: {
        tenantId: user.tenantId,
        participants: { some: { userId: user.id } },
      },
      include: this.conversationInclude(),
      orderBy: { updatedAt: 'desc' },
    });
    return {
      items: conversations.map((c) => this.toConversationResponse(c, user.id)),
    };
  }

  /** Users the caller may start a 1:1 conversation with. Neither self nor closed accounts. */
  async listContacts(user: AuthenticatedUser): Promise<ContactsResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    const users = await this.prisma.user.findMany({
      where: {
        tenantId: user.tenantId,
        deletedAt: null,
        id: { not: user.id },
        role: { in: rolesToWriteTo(user.role) },
      },
      select: { id: true, firstName: true, lastName: true, email: true, role: true },
      orderBy: [{ role: 'asc' }, { lastName: 'asc' }],
    });
    return {
      items: users.map((u) => ({
        userId: u.id,
        firstName: u.firstName,
        lastName: u.lastName,
        email: u.email,
        role: u.role,
      })),
    };
  }

  // ───── Messages ─────

  async sendMessage(dto: SendMessageDto, user: AuthenticatedUser): Promise<MessageResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    // The token may outlive the account by some minutes, long enough for a last word.
    const sender = await this.prisma.user.findFirst({
      where: { id: user.id, tenantId: user.tenantId, deletedAt: null },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!sender) throw new UnauthorizedException();
    const { tenantId, otherIds } = await this.assertParticipant(dto.conversationId, user);
    if (!this.quota.take(user.id)) {
      throw new HttpException({ code: 'RATE_LIMITED' }, HttpStatus.TOO_MANY_REQUESTS);
    }

    const created = await this.prisma.message.create({
      data: {
        id: createId(),
        tenantId,
        conversationId: dto.conversationId,
        senderId: user.id,
        body: dto.body,
      },
    });
    await this.prisma.conversation.update({
      where: { id: dto.conversationId },
      data: { updatedAt: new Date() },
    });
    const message = this.toMessageResponse(created);
    this.tenantContext.runDetached(async () => {
      // The writer too: they may have the conversation open somewhere else.
      this.live.tell([user.id, ...otherIds], 'message:new', {
        conversationId: dto.conversationId,
        message,
      });
      await this.notify(tenantId, message, sender, otherIds);
    });
    return message;
  }

  /**
   * Tells the others by notification, mail and push. Once for messages that
   * follow each other: a chat of twenty short lines would fill their mailbox
   * and use up the sending quota every school shares.
   */
  private async notify(
    tenantId: string,
    message: MessageResponseDto,
    sender: { firstName: string; lastName: string },
    recipientIds: string[],
  ): Promise<void> {
    const { conversationId, senderId, createdAt } = message;
    try {
      const alreadyTold = await this.prisma.message.findFirst({
        where: {
          conversationId,
          senderId,
          readAt: null,
          createdAt: { gte: new Date(createdAt.getTime() - SAME_EXCHANGE_MS), lt: createdAt },
        },
        select: { id: true },
      });
      if (alreadyTold) return;
      const senderName = `${sender.firstName} ${sender.lastName}`.trim();
      await Promise.all(
        recipientIds.map((recipientId) =>
          this.fanout.fanoutMessage(tenantId, recipientId, senderName, conversationId),
        ),
      );
    } catch (error) {
      this.logger.error(`Message ${message.id} was not announced: ${errorKind(error)}`);
    }
  }

  async listMessages(
    conversationId: string,
    query: ListMessagesQueryDto,
    user: AuthenticatedUser,
  ): Promise<ListMessagesResponseDto> {
    await this.assertParticipant(conversationId, user);

    const limit = Math.min(query.limit ?? 50, 100);
    const where: Prisma.MessageWhereInput = { conversationId };

    if (query.before) {
      const cursor = await this.prisma.message.findUnique({
        where: { id: query.before },
        select: { createdAt: true },
      });
      if (cursor) {
        where.createdAt = { lt: cursor.createdAt };
      }
    }

    const rows = await this.prisma.message.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map((m) => this.toMessageResponse(m));
    items.reverse();
    return { items, hasMore };
  }

  async markRead(conversationId: string, user: AuthenticatedUser): Promise<void> {
    const { otherIds } = await this.assertParticipant(conversationId, user);
    const now = new Date();
    await this.prisma.conversationParticipant.update({
      where: { conversationId_userId: { conversationId, userId: user.id } },
      data: { lastReadAt: now },
    });
    const { count } = await this.prisma.message.updateMany({
      where: { conversationId, senderId: { not: user.id }, readAt: null },
      data: { readAt: now },
    });
    if (count === 0) return;
    this.tenantContext.runDetached(async () =>
      this.live.tell(otherIds, 'message:read', { conversationId, readerId: user.id, readAt: now }),
    );
  }

  // ───── Helpers ─────

  async assertParticipant(
    conversationId: string,
    user: AuthenticatedUser,
  ): Promise<{ tenantId: string; otherIds: string[] }> {
    const c = await this.prisma.conversation.findFirst({
      where: { id: conversationId, tenantId: user.tenantId ?? undefined },
      select: { tenantId: true, participants: { select: { userId: true } } },
    });
    if (!c) {
      throw new NotFoundException({ code: 'CONVERSATION_NOT_FOUND' });
    }
    const participantIds = c.participants.map((p) => p.userId);
    if (!participantIds.includes(user.id)) {
      throw new ForbiddenException({ code: 'NOT_A_PARTICIPANT' });
    }
    return { tenantId: c.tenantId, otherIds: participantIds.filter((id) => id !== user.id) };
  }

  private conversationInclude() {
    return {
      participants: {
        include: {
          user: { select: { id: true, firstName: true, lastName: true, email: true } },
        },
      },
      messages: {
        orderBy: { createdAt: 'desc' as const },
        take: 1,
      },
    };
  }

  private toConversationResponse(
    c: {
      id: string;
      createdAt: Date;
      updatedAt: Date;
      participants: Array<{
        userId: string;
        lastReadAt: Date | null;
        user: { id: string; firstName: string; lastName: string; email: string };
      }>;
      messages: Array<{ id: string; body: string; senderId: string; createdAt: Date }>;
    },
    currentUserId: string,
  ): ConversationResponseDto {
    const participants: ParticipantSummary[] = c.participants.map((p) => ({
      userId: p.user.id,
      firstName: p.user.firstName,
      lastName: p.user.lastName,
      email: p.user.email,
    }));
    const me = c.participants.find((p) => p.userId === currentUserId);
    const lastMessage = c.messages[0];
    let unreadCount = 0;
    if (lastMessage && lastMessage.senderId !== currentUserId) {
      if (!me?.lastReadAt || lastMessage.createdAt > me.lastReadAt) {
        unreadCount = 1;
      }
    }
    return {
      id: c.id,
      createdAt: c.createdAt,
      updatedAt: c.updatedAt,
      participants,
      ...(lastMessage
        ? {
            lastMessage: {
              id: lastMessage.id,
              body: lastMessage.body,
              senderId: lastMessage.senderId,
              createdAt: lastMessage.createdAt,
            },
          }
        : {}),
      unreadCount,
    };
  }

  private toMessageResponse(m: {
    id: string;
    conversationId: string;
    senderId: string;
    body: string;
    createdAt: Date;
    readAt: Date | null;
  }): MessageResponseDto {
    return {
      id: m.id,
      conversationId: m.conversationId,
      senderId: m.senderId,
      body: m.body,
      createdAt: m.createdAt,
      readAt: m.readAt,
    };
  }
}
