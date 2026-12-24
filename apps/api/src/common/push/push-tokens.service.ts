import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

/**
 * Matches the modern `ExpoPushToken[…]` and legacy `ExponentPushToken[…]`
 * formats — mirrors `expo-server-sdk`'s `Expo.isExpoPushToken`.
 */
export const EXPO_PUSH_TOKEN_RE = /^Expo(nent)?PushToken\[[^\]]+\]$/;

/**
 * Who each phone of a school belongs to. A token identifies a phone, not a
 * person, and people take turns on it: it must belong to whoever signed in
 * last, or their screen shows the news of somebody else's children.
 *
 * Like every query, these stay inside the school of whoever makes the request.
 */
@Injectable()
export class PushTokensService {
  constructor(private readonly prisma: PrismaService) {}

  /** Gives the phone to a user, and takes it from anybody else in the school. */
  async assign(userId: string, token: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      // Two people registering the same phone at once would not see each other.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${token}, 0))`;
      await tx.user.updateMany({
        where: { expoPushToken: token, id: { not: userId } },
        data: { expoPushToken: null },
      });
      await tx.user.updateMany({
        where: { id: userId, deletedAt: null },
        data: { expoPushToken: token },
      });
    });
  }

  /** Forgets a phone that can no longer be reached. */
  async forget(token: string): Promise<void> {
    await this.prisma.user.updateMany({
      where: { expoPushToken: token },
      data: { expoPushToken: null },
    });
  }
}
