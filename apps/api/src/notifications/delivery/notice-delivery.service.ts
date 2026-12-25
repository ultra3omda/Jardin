import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma } from '@prisma/client';
import { createElement } from 'react';
import { brandOf, isUndeliverableEmail } from '@ecole-saas/shared';

import { WorkQueue } from '../../common/async/work-queue';
import { ResendService, type SendResult } from '../../common/email/resend.service';
import { NotificationEmail } from '../../common/email/templates/notification-email';
import { errorKind } from '../../common/logger/error-kind';
import { PrismaService } from '../../common/prisma/prisma.service';
import { ExpoPushService } from '../../common/push/expo-push.service';
import { TenantContextService } from '../../common/tenant/tenant-context.service';
import { destinationOf } from '../notification-destinations';
import { MailPacer, type MailLane } from './mail-pacer';
import type { Notice, NoticeSubject } from './notice';
import { recordOf } from './notice-record';
import { noticeText, type NoticeText } from './notice-text';
import { schoolSender } from './school-sender';
import { MAIL_WORDS } from './texts/mail';

const PUSHES_AT_ONCE = 5;

/** What comes back every day: by mail, it would soon be read as noise. */
const NEVER_MAILED: readonly NoticeSubject[] = ['journal'];

/**
 * The name of their page already tells something about the child. Their push opens the list of
 * notifications instead, where the parent reads the rest.
 */
const LEADS_TO_THE_LIST: readonly NoticeSubject[] = ['discipline', 'infirmary'];

const READER = {
  id: true,
  role: true,
  locale: true,
  firstName: true,
  email: true,
  emailNotificationsEnabled: true,
  expoPushToken: true,
  pushEnabled: true,
  tenant: { select: { id: true, name: true, timezone: true, brand: true } },
} satisfies Prisma.UserSelect;

type StoredReader = Prisma.UserGetPayload<{ select: typeof READER }>;
type School = NonNullable<StoredReader['tenant']>;
type Reader = Omit<StoredReader, 'tenant'> & { school: School };

/** The trace that something has been announced: writing it twice is impossible. */
export interface OnceMark {
  id: string;
  action: string;
  resource: string;
  metadata: Prisma.InputJsonObject;
}

/**
 * Tells people what happened: in their list of notifications always, by push
 * and by mail when they want it. Each reads it in their own language.
 *
 * A closed account is told nothing: whoever left the school, or asked to be
 * forgotten, has no login left to turn these messages off.
 */
@Injectable()
export class NoticeDeliveryService {
  private readonly logger = new Logger(NoticeDeliveryService.name);
  private readonly pushes = new WorkQueue(PUSHES_AT_ONCE);
  private readonly webAppUrl: string;
  private readonly mailFrom: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantContext: TenantContextService,
    private readonly resend: ResendService,
    private readonly push: ExpoPushService,
    private readonly pacer: MailPacer,
    config: ConfigService,
  ) {
    this.webAppUrl = config.get<string>('webAppUrl', 'https://klasso.tn');
    this.mailFrom = config.get<string>('email.from', 'onboarding@resend.dev');
  }

  /**
   * One person. Returns once it is in their list, without waiting for the push
   * and the mail, and never throws: what they are told about is done already.
   */
  async tell(tenantId: string, userId: string, notice: Notice): Promise<void> {
    await this.tellOpenAccount(tenantId, userId, notice, async (reader) => {
      await this.list(reader, notice);
      return true;
    });
  }

  /**
   * One person, a single time for the same `event`, however often it is
   * reported: the line in their list is the proof that they know.
   */
  async tellOfEvent(
    tenantId: string,
    userId: string,
    notice: Notice,
    event: string,
  ): Promise<void> {
    await this.tellOpenAccount(tenantId, userId, notice, async (reader) => {
      const { count } = await this.prisma.notification.createMany({
        data: [{ ...rowFor(reader, notice), id: `${event}-${userId}` }],
        skipDuplicates: true,
      });
      return count > 0;
    });
  }

  /**
   * Many people, a single time, whatever happens: the mark is written together
   * with what goes in their lists, so that neither exists without the other.
   *
   * @returns false when it had been done before.
   */
  async tellOnce(
    tenantId: string,
    userIds: readonly string[],
    notice: Notice,
    mark: OnceMark,
  ): Promise<boolean> {
    const readers = await this.openAccounts(tenantId, userIds);
    const isFirstTime = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.auditLog.createMany({
        data: [{ ...mark, tenantId }],
        skipDuplicates: true,
      });
      if (count === 0) return false;
      await tx.notification.createMany({ data: readers.map((reader) => rowFor(reader, notice)) });
      return true;
    });
    if (isFirstTime) this.reach(readers, notice, 'mass');
    return isFirstTime;
  }

  /** How many of them a notice gets to: the others only read it if they open Klasso. */
  async countReachable(tenantId: string, userIds: readonly string[]): Promise<number> {
    return (await this.openAccounts(tenantId, userIds)).filter(isWithinReach).length;
  }

  /** `write` puts the notice in their list, and says whether they still have to be reached. */
  private async tellOpenAccount(
    tenantId: string,
    userId: string,
    notice: Notice,
    write: (reader: Reader) => Promise<boolean>,
  ): Promise<void> {
    try {
      const [reader] = await this.openAccounts(tenantId, [userId]);
      if (reader && (await write(reader))) this.reach([reader], notice, 'personal');
    } catch (err) {
      this.logger.error(`${notice.subject} not told to userId=${userId}: ${errorKind(err)}`);
    }
  }

  private async openAccounts(tenantId: string, userIds: readonly string[]): Promise<Reader[]> {
    const accounts = await this.prisma.user.findMany({
      where: { id: { in: [...userIds] }, tenantId, deletedAt: null },
      select: READER,
    });
    return accounts.flatMap(({ tenant, ...account }) =>
      tenant ? [{ ...account, school: tenant }] : [],
    );
  }

  /** A failure here must not keep an emergency from the phone of a parent. */
  private async list(reader: Reader, notice: Notice): Promise<void> {
    try {
      await this.prisma.notification.create({ data: rowFor(reader, notice) });
    } catch (err) {
      this.logger.error(`${notice.subject} not listed userId=${reader.id}: ${errorKind(err)}`);
    }
  }

  /** Once the transaction of the request is over: what it cancels is told to nobody. */
  private reach(readers: readonly Reader[], notice: Notice, lane: MailLane): void {
    this.tenantContext.runDetached(async () => {
      for (const reader of readers) {
        void this.pushes
          .run(() => this.sendPush(reader, notice))
          .catch((err) => this.logger.error(`Push not written: ${errorKind(err)}`));
        if (reader.emailNotificationsEnabled && !NEVER_MAILED.includes(notice.subject)) {
          this.pacer.add(lane, () => this.sendMail(reader, notice));
        }
      }
    });
  }

  private async sendPush(reader: Reader, notice: Notice): Promise<void> {
    if (!reader.pushEnabled || !reader.expoPushToken) return;
    const { type, data } = recordOf(notice);
    const { discreet } = textFor(reader, notice);
    const screen = LEADS_TO_THE_LIST.includes(notice.subject)
      ? null
      : destinationOf(type, data, reader.role)?.mobile;
    await this.push.send({
      tenantId: reader.school.id,
      to: reader.expoPushToken,
      ...discreet,
      // The phone needs nothing else, and this travels through other companies.
      data: {
        type,
        ...(notice.subject === 'message' && { conversationId: notice.conversationId }),
        ...(screen && { screen }),
      },
    });
  }

  /** The last mail of a long list leaves minutes later: the account is read again. */
  private async sendMail({ id, school }: Reader, notice: Notice): Promise<SendResult | null> {
    const [reader] = await this.openAccounts(school.id, [id]);
    if (!reader?.emailNotificationsEnabled) return null;
    const { type } = recordOf(notice);
    const text = textFor(reader, notice);
    return this.resend.send({
      tenantId: school.id,
      kind: `notification-${type.toLowerCase()}`,
      from: schoolSender(reader.school.name, this.mailFrom),
      to: reader.email,
      subject: text.discreet.title,
      template: createElement(NotificationEmail, this.mailContent(reader, notice, text)),
    });
  }

  private mailContent(reader: Reader, notice: Notice, text: NoticeText) {
    const { locale, firstName, school } = reader;
    const words = MAIL_WORDS[locale];
    const { type, data } = recordOf(notice);
    const page = destinationOf(type, data, reader.role)?.web;
    return {
      locale,
      schoolName: school.name,
      brand: brandOf(school.brand),
      preview: text.discreet.title,
      title: text.title,
      greeting: words.greeting(firstName),
      body: text.body,
      ...(page && {
        action: {
          label: text.action,
          url: `${this.webAppUrl}/${locale}${page}`,
          copyLink: words.copyLink,
        },
      }),
      footer: words.footer(school.name),
    };
  }
}

const textFor = ({ locale, school }: Reader, notice: Notice): NoticeText =>
  noticeText(notice, { locale, timeZone: school.timezone });

const isWithinReach = (reader: Reader): boolean =>
  (reader.pushEnabled && !!reader.expoPushToken) ||
  (reader.emailNotificationsEnabled && !isUndeliverableEmail(reader.email));

function rowFor(reader: Reader, notice: Notice): Prisma.NotificationCreateManyInput {
  const { title, body } = textFor(reader, notice);
  return {
    id: createId(),
    tenantId: reader.school.id,
    userId: reader.id,
    title,
    body,
    ...recordOf(notice),
  };
}
