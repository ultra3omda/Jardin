import { createHmac } from 'node:crypto';

import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

import { OPEN_ACCOUNT } from '../../common/people/open-account';
import { PrismaService } from '../../common/prisma/prisma.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';
import { LINK_PARAMETER } from './opened-by-link.decorator';

/** The time to open the browser, on a slow network too. */
const LIFE_S = 120;
const ALGORITHM = 'HS256';

/** Answered with a page rather than with data: somebody is looking at their browser. */
export class LinkClosedException extends UnauthorizedException {
  constructor() {
    super('This link does not open this document, or not any more');
  }
}

/**
 * Addresses that open one document for a few minutes, for a browser that has no
 * session: on a phone, the app can only hand an address over to it.
 *
 * A link is signed with a key of its own. Even with the whole address, nobody
 * can use it as a session, nor find a session in the history of a browser.
 */
@Injectable()
export class DocumentLinksService {
  private readonly secret: string;

  constructor(
    config: ConfigService,
    private readonly jwt: JwtService,
    private readonly prisma: PrismaService,
  ) {
    this.secret = createHmac('sha256', config.getOrThrow<string>('jwt.accessSecret'))
      .update('document-links')
      .digest('hex');
  }

  /** The address of the document, link included. Nothing here says that it exists. */
  async mint(path: string, { id }: Pick<AuthenticatedUser, 'id'>): Promise<string> {
    const link = await this.jwt.signAsync(
      { path },
      { secret: this.secret, algorithm: ALGORITHM, subject: id, expiresIn: LIFE_S },
    );
    return `${path}?${LINK_PARAMETER}=${link}`;
  }

  /** Whose link this is, if it opens this very document and still does. */
  async holderOf(link: unknown, path: string): Promise<string | null> {
    if (typeof link !== 'string') return null;
    try {
      const claims = await this.jwt.verifyAsync<{ sub: string; path: string }>(link, {
        secret: this.secret,
        algorithms: [ALGORITHM],
      });
      return claims.path === path ? claims.sub : null;
    } catch {
      return null;
    }
  }

  /** The person who opens the document, as they are now: their account may be closed. */
  async readerBy(link: unknown, path: string): Promise<AuthenticatedUser> {
    const id = await this.holderOf(link, path);
    const reader =
      id &&
      (await this.prisma.user.findFirst({
        where: {
          id,
          ...OPEN_ACCOUNT,
          OR: [{ tenantId: null }, { tenant: { deletedAt: null } }],
        },
        select: { id: true, email: true, tenantId: true, role: true },
      }));
    if (!reader) throw new LinkClosedException();
    return reader;
  }
}
