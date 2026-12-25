import { Inject, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { type PaymentTransaction, Prisma } from '@prisma/client';

import { schoolOf } from '../attendance/classroom/school-checks';
import { waitForTurn } from '../attendance/classroom/turn';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { AuditTrailService } from '../common/audit/audit-trail.service';
import { PrismaService } from '../common/prisma/prisma.service';
import { endOfPeriod } from './billing-period';
import type { SubscriptionResponseDto } from './dto/payments.dto';
import { askTheBank } from './gateway/ask-the-bank';
import {
  ORDER_STATUS_PAID,
  ORDER_STATUS_REFUSED,
  PAYMENT_GATEWAY,
  type PaymentGateway,
} from './gateway/payment-gateway.interface';

type Order = Pick<PaymentTransaction, 'id' | 'tenantId' | 'orderNumber'>;

const LATEST_END = {
  currentPeriodEnd: { sort: 'desc', nulls: 'last' },
} satisfies Prisma.TenantSubscriptionOrderByWithRelationInput;

/**
 * The plan of a school, and what the bank says of its payments. The bank and the
 * browser come back without a session: the school is that of the order.
 */
@Injectable()
export class SubscriptionsService {
  private readonly logger = new Logger(SubscriptionsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditTrailService,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  /**
   * The plan that is running, or else the last one that ran. One that was chosen
   * and never paid is not a plan of the school.
   */
  async mine(user: AuthenticatedUser): Promise<SubscriptionResponseDto> {
    const started: Prisma.TenantSubscriptionWhereInput = {
      tenantId: schoolOf(user),
      OR: [{ currentPeriodEnd: { not: null } }, { trialEnd: { not: null } }],
    };
    const read = (where: Prisma.TenantSubscriptionWhereInput) =>
      this.prisma.tenantSubscription.findFirst({
        where,
        orderBy: LATEST_END,
        include: { plan: { select: { code: true, name: true } } },
      });
    const found = (await read({ ...started, status: 'ACTIVE' })) ?? (await read(started));
    if (!found) {
      return { id: null, planCode: null, planName: null, status: null, currentPeriodEnd: null };
    }
    const { id, plan, status, currentPeriodEnd } = found;
    // Nothing changes a row on the day its time is over.
    const isOver = status === 'ACTIVE' && !!currentPeriodEnd && currentPeriodEnd <= new Date();
    return {
      id,
      planCode: plan.code,
      planName: plan.name,
      status: isOver ? 'PAST_DUE' : status,
      currentPeriodEnd,
    };
  }

  /** Asks the bank about an order, and writes what it says. Safe to do again at any time. */
  async settle(orderNumber: string): Promise<PaymentTransaction['status']> {
    const order = await this.prisma.paymentTransaction.findUnique({ where: { orderNumber } });
    if (!order) {
      throw new NotFoundException({
        code: 'TRANSACTION_NOT_FOUND',
        message: 'Ce paiement est introuvable.',
      });
    }
    const { status, gatewayOrderId } = order;
    if (status === 'PAID') {
      await this.activate(order);
      return status;
    }
    if (!gatewayOrderId) return status;

    const { orderStatus } = await askTheBank(this.logger, () =>
      this.gateway.getStatus(gatewayOrderId),
    );
    if (orderStatus === ORDER_STATUS_PAID) {
      await this.activate(order);
      return 'PAID';
    }
    if (orderStatus !== ORDER_STATUS_REFUSED) return status;
    await this.refuse(order);
    return 'FAILED';
  }

  /**
   * "Paid" and "active" are written together. Whoever comes second finds both
   * done; what was left halfway in the past is finished.
   */
  private async activate({ id, tenantId, orderNumber }: Order): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      await waitForTurn(tx, `subscription:${tenantId}`);
      const now = new Date();
      await tx.paymentTransaction.updateMany({
        where: { id, tenantId, status: { not: 'PAID' } },
        data: { status: 'PAID', gatewayStatus: ORDER_STATUS_PAID, paidAt: now },
      });
      const bought = await tx.tenantSubscription.findFirst({
        where: { tenantId, currentPeriodEnd: null, transactions: { some: { id } } },
        include: { plan: true },
      });
      if (!bought) return;

      const start = await this.closeRunning(tx, tenantId, now);
      const currentPeriodEnd = endOfPeriod(start, bought.plan.interval);
      await tx.tenantSubscription.update({
        where: { id: bought.id },
        data: { status: 'ACTIVE', canceledAt: null, currentPeriodStart: start, currentPeriodEnd },
      });
      const metadata = {
        orderNumber,
        plan: bought.plan.name,
        startDate: start.toISOString(),
        endDate: currentPeriodEnd.toISOString(),
      };
      await this.audit.record(
        { action: 'subscription.activated', resource: 'subscription', metadata },
        { id: null, tenantId }, // The bank says so, nobody is signed in.
        {},
        tx,
      );
    });
  }

  /** The new plan takes the place of the running one, and starts when it would have ended. */
  private async closeRunning(
    tx: Prisma.TransactionClient,
    tenantId: string,
    now: Date,
  ): Promise<Date> {
    const active = { tenantId, status: 'ACTIVE' } satisfies Prisma.TenantSubscriptionWhereInput;
    const running = await tx.tenantSubscription.findFirst({
      where: { ...active, currentPeriodEnd: { gt: now } },
      orderBy: LATEST_END,
    });
    await tx.tenantSubscription.updateMany({
      where: active,
      data: { status: 'CANCELED', canceledAt: now },
    });
    return running?.currentPeriodEnd ?? now;
  }

  private async refuse({ id, tenantId }: Order): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.paymentTransaction.updateMany({
        where: { id, tenantId, status: { not: 'PAID' } },
        data: { status: 'FAILED', gatewayStatus: ORDER_STATUS_REFUSED },
      });
      if (count === 0) return;
      await tx.tenantSubscription.updateMany({
        where: { tenantId, currentPeriodEnd: null, transactions: { some: { id } } },
        data: { status: 'CANCELED', canceledAt: new Date() },
      });
    });
  }
}
