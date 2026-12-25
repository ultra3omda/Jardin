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
import { isOutdatedGivenPassword } from './given-password';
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
    const accounts = await this.findAccounts(dto);
    const target = { email: normalizeEmail(dto.email), accounts };
    const open = await this.findOpen(target, meta);
    const right = await this.findMatches(open, dto.password);
    // Passwords sent all together were let through before any of them had failed.
    const stillOpen = await this.findOpen(target, meta);

    const matches = right.filter((account) => stillOpen.includes(account));
    const usable = matches.filter((account) => !isOutdatedGivenPassword(account, dto.password));
    if (usable.length > 0) return this.pickOne(usable);
    if (matches.length > 0) {
      throw new ForbiddenException({
        code: 'GIVEN_PASSWORD_EXPIRED',
        message:
          "Ce mot de passe provisoire n'est plus accepté. Choisissez le vôtre avec « Mot de passe oublié ? ».",
      });
    }

    await this.attempts.recordFailure(target, meta);
    throw new UnauthorizedException('Invalid credentials');
  }

  /** The accounts a password may be tried on. @throws when the place it comes from has to wait. */
  private async findOpen(
    target: LoginTarget<AccountWithSchool>,
    meta: RequestMeta,
  ): Promise<readonly AccountWithSchool[]> {
    const open = await this.attempts.findOpen(target, meta.ip);
    if (open) return open;
    await this.attempts.recordRefusal(target, meta);
    throw new ForbiddenException({
      code: 'ACCOUNT_TEMPORARILY_LOCKED',
      message:
        'Trop de tentatives de connexion. Réessayez dans quelques minutes ou réinitialisez votre mot de passe.',
    });
  }

  private async findAccounts({ email, tenantSlug }: LoginDto): Promise<AccountWithSchool[]> {
    const accounts = await this.prisma.user.findMany({
      where: openAccountsWhere(email, tenantSlug),
      include: { tenant: true },
    });
    return [...accounts].sort(byPriority).slice(0, MAX_ACCOUNTS_TRIED);
  }

  private async findMatches(
    accounts: readonly AccountWithSchool[],
    password: string,
  ): Promise<AccountWithSchool[]> {
    const hashes = accounts.map(({ passwordHash }) => passwordHash);
    const isRight = await Promise.all(
      (hashes.length > 0 ? hashes : [this.nobodysHash]).map((hash) =>
        bcrypt.compare(password, hash),
      ),
    );
    return accounts.filter((_, index) => isRight[index]);
  }

  /**
   * A platform account belongs to no school, so nobody could ask for it by
   * name: it wins over the school accounts that share its e-mail and password.
   */
  private pickOne(matches: readonly AccountWithSchool[]): AccountWithSchool {
    const [first, ...others] = matches;
    if (others.length === 0 || first!.tenantId === null) return first!;
    const schools = matches.flatMap(({ tenant }) => (tenant ? [tenant] : []));
    throw new BadRequestException({
      code: 'TENANT_SLUG_REQUIRED',
      message: 'Multiple accounts match this email. Specify tenantSlug.',
      availableTenantSlugs: schools.map(({ slug }) => slug),
      availableTenants: schools.map(({ slug, name }) => ({ slug, name })),
    });
  }
}

/** Platform accounts first, then the most recently used. */
function byPriority(a: AccountWithSchool, b: AccountWithSchool): number {
  if ((a.tenantId === null) !== (b.tenantId === null)) return a.tenantId === null ? -1 : 1;
  return (b.lastLoginAt?.getTime() ?? 0) - (a.lastLoginAt?.getTime() ?? 0);
}
