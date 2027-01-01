import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  OnGatewayConnection,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';

import { LiveConnectionsService } from '../auth/core/live-connections.service';
import type { JwtPayload } from '../auth/strategies/jwt.strategy';
import { errorKind } from '../common/logger/error-kind';
import { OPEN_ACCOUNT } from '../common/people/open-account';
import { PrismaService } from '../common/prisma/prisma.service';
import type { MessageResponseDto } from './dto/messaging.dto';

/** A page only ever sends its token, when it connects. */
const MAX_FRAME_BYTES = 10_000;
const MS_PER_SECOND = 1000;

export interface LiveEvents {
  'message:new': { conversationId: string; message: MessageResponseDto };
  'message:read': { conversationId: string; readerId: string; readAt: Date };
}

interface LiveSocket extends Socket {
  /** When its token ends (ms). Zero as soon as it has been hung up on. */
  data: { endsAt: number };
}

/**
 * What happens in the conversations of a person, told at once to the pages they
 * have open. One way only: pages write through the REST routes, which already
 * deal with expired sessions, rights, validation and limits.
 *
 * A page connects with `auth: { token }`, its access token, and the connection
 * ends with that token; the page then connects again with its next one. A
 * refusal carries the status a request would have got (`error.data.status`).
 *
 * Any site may connect (`origin: '*'`): it takes the token, which no browser
 * sends by itself.
 */
@WebSocketGateway({
  namespace: '/messaging',
  cors: { origin: '*' },
  maxHttpBufferSize: MAX_FRAME_BYTES,
})
export class MessagingGateway implements OnGatewayInit<Namespace>, OnGatewayConnection {
  private readonly logger = new Logger(MessagingGateway.name);

  @WebSocketServer()
  private readonly namespace!: Namespace;

  constructor(
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
    private readonly liveConnections: LiveConnectionsService,
  ) {}

  afterInit(namespace: Namespace): void {
    namespace.use((socket, next) => {
      this.admit(socket as LiveSocket).then(
        () => next(),
        (error: unknown) => next(this.refusal(error)),
      );
    });
  }

  handleConnection(socket: LiveSocket): void {
    const { endsAt } = socket.data;
    const timer = setTimeout(() => socket.disconnect(true), endsAt - Date.now());
    socket.once('disconnect', () => clearTimeout(timer));
  }

  /** Tells the open pages of these people, if they have any. */
  tell<E extends keyof LiveEvents>(userIds: string[], event: E, payload: LiveEvents[E]): void {
    // For Socket.IO, no room at all means everybody.
    if (userIds.length === 0) return;
    this.namespace.to(userIds.map(roomOf)).emit(event, payload);
  }

  private async admit(socket: LiveSocket): Promise<void> {
    const { sub: userId, tenantId, exp = 0 } = await this.readToken(socket);
    if (!tenantId) throw new ForbiddenException();

    // Known before the account is read: closed in between, it is hung up on.
    socket.data.endsAt = exp * MS_PER_SECOND;
    const forget = this.liveConnections.add(userId, () => {
      socket.data.endsAt = 0;
      socket.disconnect(true);
    });
    socket.conn.once('close', forget);

    const account = await this.prisma.user.findFirst({
      where: { id: userId, tenantId, ...OPEN_ACCOUNT },
      select: { id: true },
    });
    if (!account || socket.data.endsAt === 0) throw new UnauthorizedException();
    await socket.join(roomOf(userId));
  }

  private async readToken(socket: Socket): Promise<JwtPayload> {
    const { token } = socket.handshake.auth as { token?: unknown };
    try {
      return await this.jwt.verifyAsync<JwtPayload>(String(token));
    } catch {
      throw new UnauthorizedException();
    }
  }

  private refusal(error: unknown): Error {
    const isExpected = error instanceof HttpException;
    if (!isExpected) this.logger.error(`Live connection failed: ${errorKind(error)}`);
    const status = isExpected ? error.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    return Object.assign(new Error('CONNECTION_REFUSED'), { data: { status } });
  }
}

function roomOf(userId: string): string {
  return `user:${userId}`;
}
