import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Tenant, User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PrismaService } from '../../common/prisma/prisma.service';
import { normalizeEmail } from '../../users/accounts/new-account';
import type { LoginDto } from '../dto/login.dto';
import { openAccountsWhere } from '../utils/open-accounts.utils';
import type { RequestMeta } from '../utils/request-meta.utils';
import { LoginAttemptsService, type LoginTarget } from './login-attempts.service';

const DEFAULT_BCRYPT_ROUNDS = 12;
/**
 * Accounts of one e-mail a password is tried on. Each one costs a slow hash;
 * beyond that, the login page of the school names the account to try.
 */
const MAX_ACCOUNTS_TRIED = 5;
/** A bcrypt hash is 29 characters of cost and salt, then 31 of digest. */
const EMPTY_DIGEST = '.'.repeat(31);

export type AccountWithSchool = User & { tenant: Tenant | null };

interface AccountTarget extends LoginTarget {
  account: AccountWithSchool | null;
}

/**
 * Finds the account an e-mail and a password open. Until the password is right,
 * the answer and the time it takes are the same whether the e-mail belongs to
 * nobody, to one account or to several.
 */
@Injectable()
export class CredentialsService {
  /** No password has this hash, and checking it takes as long as a real one. */
  private readonly nobodysHash: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly attempts: LoginAttemptsService,
    config: ConfigService,
  ) {
    const rounds = config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS);
    this.nobodysHash = `${bcrypt.genSaltSync(rounds)}${EMPTY_DIGEST}`;
  }

  /** @throws the refusal to answer with, when no account can be singled out. */
  async authenticate(dto: LoginDto, meta: RequestMeta): Promise<AccountWithSchool> {
    const targets = await this.findTargets(dto);
    const isWaiting = await Promise.all(
      targets.map((target) => this.attempts.mustWait(target, meta.ip)),
    );
    const waiting = targets.filter((_, index) => isWaiting[index]);
    const tried = targets.filter((_, index) => !isWaiting[index]);

    const matches = await this.findMatches(tried, dto.password);
    if (matches.length > 0) return this.pickOne(matches);

    await Promise.all([
      ...tried.map((target) => this.attempts.recordFailure(target, meta)),
      ...waiting.map((target) => this.attempts.recordRefusal(target, meta)),
    ]);
    if (waiting.length === 0) throw new UnauthorizedException('Invalid credentials');
    throw new ForbiddenException({
      code: 'ACCOUNT_TEMPORARILY_LOCKED',
      message:
        'Trop de tentatives de connexion. Réessayez dans quelques minutes ou réinitialisez votre mot de passe.',
    });
  }

  private async findTargets({ email, tenantSlug }: LoginDto): Promise<AccountTarget[]> {
    const accounts = await this.prisma.user.findMany({
      where: openAccountsWhere(email, tenantSlug),
      include: { tenant: true },
    });
    const tried: (AccountWithSchool | null)[] =
      accounts.length > 0 ? [...accounts].sort(byPriority).slice(0, MAX_ACCOUNTS_TRIED) : [null];
    return tried.map((account) => ({ email: normalizeEmail(email), account }));
  }

  private async findMatches(
    targets: readonly AccountTarget[],
    password: string,
  ): Promise<AccountWithSchool[]> {
    const checked = await Promise.all(
      targets.map(async ({ account }) => {
        const isRight = await bcrypt.compare(password, account?.passwordHash ?? this.nobodysHash);
        return isRight ? account : null;
      }),
    );
    return checked.filter((account) => account !== null);
  }

  /**
   * A platform account belongs to no school, so nobody could ask for it by
   * name: it wins over the school accounts that share its e-mail and password.
   */
  private pickOne(matches: readonly AccountWithSchool[]): AccountWithSchool {
    const [first, ...others] = matches;
    if (others.length === 0 || first!.tenantId === null) return first!;
    throw new BadRequestException({
      code: 'TENANT_SLUG_REQUIRED',
      message: 'Multiple accounts match this email. Specify tenantSlug.',
      availableTenantSlugs: matches.flatMap(({ tenant }) => (tenant ? [tenant.slug] : [])),
    });
  }
}

/** Platform accounts first, then the most recently used. */
function byPriority(a: AccountWithSchool, b: AccountWithSchool): number {
  if ((a.tenantId === null) !== (b.tenantId === null)) return a.tenantId === null ? -1 : 1;
  return (b.lastLoginAt?.getTime() ?? 0) - (a.lastLoginAt?.getTime() ?? 0);
}
