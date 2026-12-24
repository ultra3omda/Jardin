import { type ExecutionContext, Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { ExtractJwt } from 'passport-jwt';

import { IS_PUBLIC_KEY } from '../../auth/decorators/public.decorator';
import { DocumentLinksService } from '../../auth/document-links/document-links.service';
import { linkOf } from '../../auth/document-links/opened-by-link.decorator';
import type { JwtPayload } from '../../auth/strategies/jwt.strategy';

const bearerToken = ExtractJwt.fromAuthHeaderAsBearerToken();

/**
 * Counts requests per person, and per address for whoever is not signed in.
 *
 * One address may stand for a whole school, or for all the customers of a
 * mobile operator: counted together, they would shut each other out. The place
 * still counts for somebody signed in, since the visitors of the demo schools
 * share their accounts.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  @Inject(JwtService)
  private readonly jwt!: JwtService;

  @Inject(DocumentLinksService)
  private readonly links!: DocumentLinksService;

  /** The library passes the route too, which the type of its method leaves out. */
  protected override async getTracker(req: Request, route?: ExecutionContext): Promise<string> {
    const address = String(req.ip);
    const personId = this.isOpenToAnybody(route) ? null : await this.findPerson(req, route);
    return personId ? `${personId}@${address}` : address;
  }

  /**
   * Such a route does not look at the token: with several accounts, one visitor
   * would have as many times its limit, on passwords for one.
   */
  private isOpenToAnybody(route?: ExecutionContext): boolean {
    if (!route) return false;
    return Boolean(
      this.reflector.getAllAndOverride(IS_PUBLIC_KEY, [route.getHandler(), route.getClass()]),
    );
  }

  /**
   * Runs before the request is authenticated, so it checks the token itself: a
   * forged one must neither open a new counter nor use up that of its victim.
   */
  private async findPerson(req: Request, route?: ExecutionContext): Promise<string | null> {
    const link = route && linkOf(req, route, this.reflector);
    if (link !== undefined) return this.links.holderOf(link, req.path);
    const token = bearerToken(req);
    if (!token) return null;
    try {
      const { sub } = await this.jwt.verifyAsync<JwtPayload>(token);
      return sub;
    } catch {
      return null;
    }
  }
}
