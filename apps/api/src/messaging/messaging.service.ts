import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { createId } from '@paralleldrive/cuid2';

import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { errorKind } from '../common/logger/error-kind';
import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import { TenantContextService } from '../common/tenant/tenant-context.service';
import { NotificationFanoutService } from '../notifications/notification-fanout.service';
import { ConversationsService } from './conversations.service';
import type {
  ListMessagesQueryDto,
  ListMessagesResponseDto,
  MessageResponseDto,
  SendMessageDto,
} from './dto/messaging.dto';
import { MessageQuota } from './message-quota';
import { MessagingGateway } from './messaging.gateway';

/** Unread messages less than this apart are one exchange, announced once. */
const SAME_EXCHANGE_MS = 60 * 60_000;

const RECIPIENT_INACTIVE = {
  code: 'RECIPIENT_INACTIVE',
  message: "Cette personne n'est plus dans l'établissement : elle ne lirait pas votre message.",
};

/** What two people of a school write to each other, for the two of them only. */
@Injectable()
export class MessagingService {
  private readonly logger = new Logger(MessagingService.name);
  private readonly quota = new MessageQuota();

  constructor(
    private readonly prisma: PrismaService,
    private readonly fanout: NotificationFanoutService,
    private readonly tenantContext: TenantContextService,
    private readonly live: MessagingGateway,
    private readonly conversations: ConversationsService,
  ) {}

  async sendMessage(dto: SendMessageDto, user: AuthenticatedUser): Promise<MessageResponseDto> {
    if (!user.tenantId) {
      throw new ForbiddenException({ code: 'TENANT_REQUIRED' });
    }
    // The token may outlive the account by some minutes, long enough for a last word.
    const sender = await this.prisma.user.findFirst({
      where: { id: user.id, tenantId: user.tenantId, ...OPEN_ACCOUNT },
      select: { id: true, firstName: true, lastName: true },
    });
    if (!sender) throw new UnauthorizedException();
    const { tenantId, participants } = await this.conversations.findOrThrow(
      dto.conversationId,
      user,
    );
    const others = participants.map((participant) => participant.user).filter(isNot(user));
    if (others.every(({ deletedAt }) => deletedAt)) {
      throw new BadRequestException(RECIPIENT_INACTIVE);
    }
    const otherIds = others.map(({ id }) => id);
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
    await this.conversations.findOrThrow(conversationId, user);

    const limit = Math.min(query.limit ?? 50, 100);
    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      ...(query.before && { cursor: { id: query.before }, skip: 1 }),
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map((m) => this.toMessageResponse(m));
    items.reverse();
    return { items, hasMore };
  }

  async markRead(conversationId: string, user: AuthenticatedUser): Promise<void> {
    const { participants } = await this.conversations.findOrThrow(conversationId, user);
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
    const others = participants.map((participant) => participant.user).filter(isNot(user));
    this.tenantContext.runDetached(async () =>
      this.live.tell(
        others.map(({ id }) => id),
        'message:read',
        { conversationId, readerId: user.id, readAt: now },
      ),
    );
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

const isNot =
  (user: AuthenticatedUser) =>
  ({ id }: { id: string }): boolean =>
    id !== user.id;
