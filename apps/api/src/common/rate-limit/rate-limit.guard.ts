import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { ExtractJwt } from 'passport-jwt';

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

  protected override async getTracker(req: Request): Promise<string> {
    const address = String(req.ip);
    const personId = await this.findPerson(req);
    return personId ? `${personId}@${address}` : address;
  }

  /**
   * Runs before the request is authenticated, so it checks the token itself: a
   * forged one must neither open a new counter nor use up that of its victim.
   */
  private async findPerson(req: Request): Promise<string | null> {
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
