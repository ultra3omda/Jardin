import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { type Prisma, UserRole, type User } from '@prisma/client';

import { WorkQueue } from '../../common/async/work-queue';
import { PrismaService } from '../../common/prisma/prisma.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { ParentLinksService } from '../../parent-relations/parent-links.service';
import {
  findSchoolOfAccount,
  normalizeEmail,
  prepareAccount,
  type PreparedAccount,
} from './new-account';
import type { SchoolAccountRole } from './school-account.roles';
import { WelcomeMailService } from './welcome-mail.service';

const DEFAULT_BCRYPT_ROUNDS = 12;
/**
 * bcrypt runs on the 4 threads Node shares between everything it does in the
 * background. One is left free, or nobody could sign in during a long import:
 * all the imports under way share the others.
 */
const HASHES_AT_ONCE = 3;
/** The insert itself takes about a second; the margin is for a busy database. */
const INSERT_TRANSACTION = { timeout: 60_000, maxWait: 10_000 } as const;

export interface PersonToAdd {
  /** Where the person is in the file, to name the row in the result. */
  row: number;
  email: string;
  firstName: string;
  lastName: string;
}

export type SkipReason = 'DUPLICATE_ROW' | 'EMAIL_ALREADY_USED' | 'ACCOUNT_DEACTIVATED';

export interface SkippedPerson {
  row: number;
  email: string;
  reason: SkipReason;
  /** The account of the school that already uses the address. */
  accountId?: string;
  role?: User['role'];
}

/** `tempPassword` leaves the server here and nowhere else. */
export interface AccountCredentials extends Omit<PersonToAdd, 'row'> {
  role: SchoolAccountRole;
  tempPassword: string;
}

type Holder = Pick<User, 'id' | 'email' | 'role' | 'deletedAt'>;

/** Opens the accounts of a whole list of people: hundreds at once, or none. */
@Injectable()
export class BulkAccountsService {
  private readonly hashing = new WorkQueue(HASHES_AT_ONCE);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly welcomeMail: WelcomeMailService,
    private readonly parentLinks: ParentLinksService,
    private readonly tenantContext: TenantContextService,
  ) {}

  /** People of the list who cannot be added, and why. Writes nothing. */
  async findSkipped(tenantId: string, people: readonly PersonToAdd[]): Promise<SkippedPerson[]> {
    return (await this.sort(tenantId, people)).skipped;
  }

  async create(
    tenantId: string,
    role: SchoolAccountRole,
    people: readonly PersonToAdd[],
  ): Promise<{ accounts: AccountCredentials[]; skipped: SkippedPerson[] }> {
    const { newcomers, skipped } = await this.sort(tenantId, people);
    const prepared = await this.prepareAll(tenantId, role, newcomers);
    const inserted = await this.insert(tenantId, prepared);

    // Somebody else may have added one of them while the passwords were hashed.
    const overtaken = newcomers
      .filter((_, index) => !inserted.has(prepared[index]!.data.id))
      .map(({ row, email }): SkippedPerson => ({ row, email, reason: 'EMAIL_ALREADY_USED' }));
    const created = prepared.filter(({ data }) => inserted.has(data.id));

    this.welcomeMail.schedule(
      tenantId,
      created.map(({ data }) => data),
    );
    return {
      accounts: created.map(({ data, tempPassword }) => ({
        email: data.email,
        firstName: data.firstName,
        lastName: data.lastName,
        role,
        tempPassword,
      })),
      skipped: [...skipped, ...overtaken].sort((a, b) => a.row - b.row),
    };
  }

  private async sort(
    tenantId: string,
    people: readonly PersonToAdd[],
  ): Promise<{ newcomers: PersonToAdd[]; skipped: SkippedPerson[] }> {
    const listed = people.map((person) => ({ ...person, email: normalizeEmail(person.email) }));
    const holders = await this.findHolders(
      tenantId,
      listed.map(({ email }) => email),
    );

    const seen = new Set<string>();
    const newcomers: PersonToAdd[] = [];
    const skipped: SkippedPerson[] = [];
    for (const person of listed) {
      const { row, email } = person;
      const holder = holders.get(email);
      if (seen.has(email)) skipped.push({ row, email, reason: 'DUPLICATE_ROW' });
      else if (holder) skipped.push({ row, email, ...describeHolder(holder) });
      else newcomers.push(person);
      seen.add(email);
    }
    return { newcomers, skipped };
  }

  private async findHolders(tenantId: string, emails: string[]): Promise<Map<string, Holder>> {
    const holders = await this.prisma.user.findMany({
      where: { tenantId, email: { in: emails } },
      select: { id: true, email: true, role: true, deletedAt: true },
    });
    return new Map(holders.map((holder) => [holder.email, holder]));
  }

  private async prepareAll(
    tenantId: string,
    role: SchoolAccountRole,
    people: readonly PersonToAdd[],
  ): Promise<PreparedAccount[]> {
    const school = await findSchoolOfAccount(this.prisma, tenantId);
    const rounds = this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS);
    const prepared: PreparedAccount[] = [];
    // A few at a time, so that two imports go forward together.
    for (let start = 0; start < people.length; start += HASHES_AT_ONCE) {
      const batch = people.slice(start, start + HASHES_AT_ONCE);
      const accounts = batch.map((person) =>
        this.hashing.run(() => prepareAccount(school, { ...person, role }, rounds)),
      );
      prepared.push(...(await Promise.all(accounts)));
    }
    return prepared;
  }

  /** @returns the ids that were really inserted. */
  private async insert(
    tenantId: string,
    prepared: readonly PreparedAccount[],
  ): Promise<Set<string>> {
    if (prepared.length === 0) return new Set();
    const data = prepared.map((account) => account.data);
    const inserted = await this.prisma.$transaction(async (tx) => {
      await tx.user.createMany({ data, skipDuplicates: true });
      const accounts = await tx.user.findMany({
        where: { tenantId, id: { in: data.map(({ id }) => id) } },
        select: { id: true, email: true, role: true },
      });
      const parents = accounts.filter(({ role }) => role === UserRole.PARENT);
      if (parents.length > 0) await this.linkChildren(tx, tenantId, parents);
      return accounts;
    }, INSERT_TRANSACTION);
    return new Set(inserted.map(({ id }) => id));
  }

  /** As when a parent is added one by one: the file of a child often names them already. */
  private async linkChildren(
    tx: Prisma.TransactionClient,
    tenantId: string,
    parents: readonly Pick<User, 'id' | 'email'>[],
  ): Promise<void> {
    const pupils = await tx.student.findMany({
      where: { tenantId, parentEmail: { not: '' } },
      select: { parentEmail: true },
    });
    const named = new Set(pupils.map(({ parentEmail }) => normalizeEmail(parentEmail)));
    const expected = parents.filter(({ email }) => named.has(email));
    for (const { id, email } of expected) {
      const author = { actor: { id: this.authorId(), tenantId } };
      await this.parentLinks.openForAddress(tx, { id, email, tenantId }, author);
    }
  }

  /** Whoever sent the list: a child is never opened to somebody without a name to answer for it. */
  private authorId(): string {
    const userId = this.tenantContext.get()?.userId;
    if (!userId) throw new Error('Nobody is signed in: the children cannot be linked.');
    return userId;
  }
}

function describeHolder(holder: Holder): Pick<SkippedPerson, 'reason' | 'accountId' | 'role'> {
  return {
    reason: holder.deletedAt ? 'ACCOUNT_DEACTIVATED' : 'EMAIL_ALREADY_USED',
    accountId: holder.id,
    role: holder.role,
  };
}
