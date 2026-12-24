import { ForbiddenException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UserRole, type Prisma, type User } from '@prisma/client';
import * as bcrypt from 'bcrypt';

import { PasswordLinksService } from '../../auth/core/password-links.service';
import { EmailVerificationService } from '../../auth/email-verification.service';
import type { RequestMeta } from '../../auth/utils/request-meta.utils';
import { DemoSchoolsService } from '../../common/demo/demo-schools.service';
import { sameText } from '../../common/prisma/same-text';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { DEMO_PERSONA_MAP } from '../../demo-login/demo-login.constants';
import { generateTemporaryPassword } from './temporary-password';
import { WelcomeMailService, type WelcomeMailRecipient } from './welcome-mail.service';

const DEFAULT_BCRYPT_ROUNDS = 12;

/** The addresses the one-click sign-in of the demo looks its accounts up by. */
const ADDRESSES_OF_THE_DEMO = Object.values(DEMO_PERSONA_MAP).map(({ email }) => email);

type Tx = Prisma.TransactionClient;
type Former = Pick<User, 'id' | 'role' | 'email'>;

/**
 * What follows when a school corrects the address of an account. A stranger may have read what
 * was sent to the former one: nothing they hold may open the account any more.
 */
@Injectable()
export class NewAddressService {
  constructor(
    private readonly config: ConfigService,
    private readonly passwordLinks: PasswordLinksService,
    private readonly emailVerification: EmailVerificationService,
    private readonly welcomeMail: WelcomeMailService,
    private readonly tenantContext: TenantContextService,
    private readonly demoSchools: DemoSchoolsService,
  ) {}

  /**
   * Every visitor signs in to a demo school with the same accounts, found by their address: with
   * another one, the next visitors would be given a new account, without a class or a child.
   */
  async refuseSharedAddress(tenantId: string, email: string): Promise<void> {
    if (!ADDRESSES_OF_THE_DEMO.includes(email)) return;
    if (!(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_ADDRESS_SHARED',
      message:
        'Cette adresse ouvre un compte de démonstration partagé entre les visiteurs : elle ne peut pas changer.',
    });
  }

  /** The hash of a password nobody knows. Slow on purpose: to make before the transaction. */
  async unknownPassword(): Promise<string> {
    const rounds = this.config.get<number>('bcryptRounds', DEFAULT_BCRYPT_ROUNDS);
    return bcrypt.hash(generateTemporaryPassword(), rounds);
  }

  /** The links already sent would open the account to whoever kept them. */
  async endLinks(tx: Tx, userId: string, at: Date): Promise<void> {
    await this.passwordLinks.endAll(tx, userId, at);
    await tx.emailVerificationToken.updateMany({
      where: { userId, consumedAt: null },
      data: { consumedAt: at },
    });
  }

  /**
   * Somebody chose a password, through a link sent to the former address: it stops working, and
   * the account waits for its owner as if nobody had ever come in. The password given by the
   * school stays: no mail has told it.
   *
   * @returns whether there was one.
   */
  async forgetChosenPassword(tx: Tx, userId: string, unknownPassword: string): Promise<boolean> {
    const { count } = await tx.user.updateMany({
      where: { id: userId, passwordChangedAt: { not: null } },
      data: { passwordHash: unknownPassword, passwordChangedAt: null, lastLoginAt: null },
    });
    return count > 0;
  }

  /**
   * The files of their children that name the former address: left there, it would link the
   * children to whoever is given an account with it one day.
   */
  async followOnFiles(
    tx: Tx,
    tenantId: string,
    { id, role, email }: Former,
    newEmail: string,
  ): Promise<void> {
    if (role !== UserRole.PARENT) return;
    await tx.student.updateMany({
      where: {
        tenantId,
        parentEmail: sameText(email),
        parentRelations: { some: { parentUserId: id } },
      },
      data: { parentEmail: newEmail },
    });
  }

  /** Whoever has a password only confirms the new address. The others are sent a link to choose one. */
  sendWayIn(
    tenantId: string,
    account: WelcomeMailRecipient,
    hasPassword: boolean,
    meta?: RequestMeta,
  ): void {
    if (hasPassword) {
      this.tenantContext.runDetached(() => this.emailVerification.mintAndSend(account, meta));
    } else {
      this.welcomeMail.schedule(tenantId, [account]);
    }
  }
}
