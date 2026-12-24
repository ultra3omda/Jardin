import {
  BadGatewayException,
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createId } from '@paralleldrive/cuid2';
import type { Prisma, SubscriptionPlan } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import type { RequestMeta } from '../auth/utils/request-meta.utils';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { DemoSchoolsService } from '../common/demo/demo-schools.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { MILLIMES } from '../common/validation/is-amount';
import { CURRENT_STUDENT } from '../students/student-roster';
import type {
  CheckoutResponseDto,
  PaymentReturnResponseDto,
  SubscriptionPlanDto,
} from './dto/payments.dto';
import { askTheBank } from './gateway/ask-the-bank';
import {
  type CreatePaymentResult,
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './gateway/payment-gateway.interface';
import { SubscriptionsService } from './subscriptions.service';

const CURRENCY_TND = '788';
const MILLIMES_IN_A_DINAR = 10 ** MILLIMES;

/**
 * Order numbers we mint look like `SUB` + a 24-char cuid2 slice (lowercase
 * alphanumeric). The return + callback endpoints are public and take this as
 * an untrusted query param, so we validate the shape before any DB lookup or
 * gateway round-trip — this cheaply rejects probing/enumeration garbage.
 */
const ORDER_NUMBER_RE = /^SUB[0-9a-z]{24}$/;
const ORDER_ID_LENGTH = 24;

/** What a school is about to pay. */
interface Bill {
  plan: SubscriptionPlan;
  studentCount: number;
  amount: Prisma.Decimal;
}

@Injectable()
export class PaymentsService {
  private readonly logger = new Logger(PaymentsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly audit: AuditTrailService,
    private readonly subscriptions: SubscriptionsService,
    private readonly demoSchools: DemoSchoolsService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  /** The plans a school can take today. */
  async listPlans(): Promise<SubscriptionPlanDto[]> {
    const plans = await this.prisma.subscriptionPlan.findMany({
      where: { active: true },
      orderBy: { price: 'asc' },
    });
    return plans.map(({ code, name, interval, price, currency, maxStudents }) => ({
      code,
      name,
      interval,
      price: price.toNumber(),
      currency,
      maxStudents,
    }));
  }

  /**
   * The bank is asked first, and what is awaited is written after: a bank that
   * is not set up, or does not answer, leaves nothing behind.
   */
  async checkout(
    planCode: string,
    user: AuthenticatedUser,
    meta: RequestMeta,
  ): Promise<CheckoutResponseDto> {
    const tenantId = schoolOf(user);
    await this.assertNotDemo(tenantId);
    const bill = await this.billOf(tenantId, planCode);
    const { plan, studentCount, amount } = bill;
    const orderNumber = `SUB${createId().slice(0, ORDER_ID_LENGTH)}`; // ≤ 32 chars, unique
    const { gatewayOrderId, redirectUrl } = await this.register(orderNumber, bill, user);

    await this.prisma.$transaction(async (tx) => {
      // Holds the chosen plan until it is paid.
      const { id: subscriptionId } = await tx.tenantSubscription.create({
        data: { id: createId(), tenantId, planId: plan.id, status: 'TRIALING' },
      });
      await tx.paymentTransaction.create({
        data: {
          id: createId(),
          tenantId,
          subscriptionId,
          orderNumber,
          gatewayOrderId,
          amount,
          currency: plan.currency,
          status: 'PENDING',
        },
      });
      const metadata = {
        orderNumber,
        plan: plan.name,
        studentsCount: studentCount,
        amount: amount.toNumber(),
      };
      await this.audit.record(
        { action: 'subscription.checkout_started', resource: 'subscription', metadata },
        user,
        meta,
        tx,
      );
    });

    return {
      orderNumber,
      redirectUrl,
      studentCount,
      amount: amount.toNumber(),
      currency: plan.currency,
    };
  }

  /**
   * Browser return — re-verifies server-side (never trusts the redirect alone). A bank that
   * does not say what became of a payment has not refused it: it is not confirmed yet, and
   * must not be made a second time.
   */
  async handleReturn(orderNumber: string): Promise<PaymentReturnResponseDto> {
    if (!ORDER_NUMBER_RE.test(orderNumber ?? '')) {
      throw new BadRequestException({
        code: 'INVALID_ORDER_NUMBER',
        message: 'Ce numéro de paiement est incomplet.',
      });
    }
    try {
      return { orderNumber, status: await this.subscriptions.settle(orderNumber) };
    } catch (error) {
      if (!(error instanceof BadGatewayException)) throw error;
      return { orderNumber, status: 'PENDING' }; // Why is in the log: see `askTheBank`.
    }
  }

  /**
   * ClicToPay S2S callback: a signal, not proof. It carries no HMAC, so the
   * boundary is that we ask the bank ourselves, which is why a forged one cannot
   * mark a payment PAID. An unknown order gets the same answer as a known one.
   * What could not be checked is not acknowledged: the bank then calls again.
   */
  async handleCallback(orderNumber: string | undefined): Promise<void> {
    if (!orderNumber || !ORDER_NUMBER_RE.test(orderNumber)) return;
    try {
      await this.subscriptions.settle(orderNumber);
    } catch (error) {
      if (error instanceof NotFoundException) return;
      this.logger.error(`callback verify failed for ${orderNumber}: ${String(error)}`);
      throw new ServiceUnavailableException({ code: 'PAYMENT_NOT_VERIFIED' });
    }
  }

  /** Anybody can sign in as the director of a demo school: the bank must not be asked for them. */
  private async assertNotDemo(tenantId: string): Promise<void> {
    if (!(await this.demoSchools.isDemo(tenantId))) return;
    throw new ForbiddenException({
      code: 'DEMO_NO_PAYMENT',
      message: "Le paiement en ligne n'est pas ouvert dans une école de démonstration.",
    });
  }

  /** The price of a plan is for one pupil: those of today are counted, not those who left. */
  private async billOf(tenantId: string, planCode: string): Promise<Bill> {
    const plan = await this.prisma.subscriptionPlan.findFirst({
      where: { code: planCode, active: true },
    });
    if (!plan) {
      throw new NotFoundException({
        code: 'PLAN_NOT_FOUND',
        message: "Cette formule d'abonnement n'est plus proposée.",
      });
    }
    const studentCount = await this.prisma.student.count({
      where: { tenantId, ...CURRENT_STUDENT },
    });
    if (studentCount < 1) {
      throw new BadRequestException({
        code: 'NO_STUDENTS_TO_BILL',
        message: 'Ajoutez au moins un élève avant de prendre un abonnement.',
      });
    }
    // Enforce the tier's student cap (maxStudents null = unlimited / Pro).
    if (plan.maxStudents !== null && studentCount > plan.maxStudents) {
      throw new BadRequestException({
        code: 'PLAN_STUDENT_LIMIT_EXCEEDED',
        message: `Cette formule est limitée à ${plan.maxStudents} élèves (vous en avez ${studentCount}). Choisissez une formule plus large.`,
        studentCount,
        maxStudents: plan.maxStudents,
      });
    }
    const amount = plan.price.mul(studentCount);
    if (amount.lte(0)) {
      throw new BadRequestException({
        code: 'INVALID_AMOUNT',
        message: "Cette formule n'a pas de prix : elle ne peut pas être payée.",
      });
    }
    return { plan, studentCount, amount };
  }

  private async register(
    orderNumber: string,
    { plan, amount }: Bill,
    user: AuthenticatedUser,
  ): Promise<CreatePaymentResult> {
    const { locale } = await this.prisma.user.findUniqueOrThrow({
      where: { id: user.id },
      select: { locale: true },
    });
    const webUrl = this.config.getOrThrow<string>('webAppUrl');
    return askTheBank(this.logger, () =>
      this.gateway.createPayment({
        orderNumber,
        amountMillimes: amount.mul(MILLIMES_IN_A_DINAR).toNumber(),
        currency: CURRENCY_TND,
        returnUrl: `${webUrl}/${locale}/billing/subscription?order=${orderNumber}`,
        language: 'fr',
        description: `Abonnement ${plan.name}`,
      }),
    );
  }
}
