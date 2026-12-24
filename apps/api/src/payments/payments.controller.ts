import { Body, Controller, Get, HttpCode, HttpStatus, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { UserRole } from '@prisma/client';
import type { Request } from 'express';

import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/decorators/current-user.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { getRequestMeta } from '../auth/utils/request-meta.utils';
import { PaymentsService } from './payments.service';
import { SubscriptionsService } from './subscriptions.service';
import {
  CheckoutDto,
  CheckoutResponseDto,
  PaymentReturnResponseDto,
  SubscriptionPlanDto,
  SubscriptionResponseDto,
} from './dto/payments.dto';

/**
 * GTM — Abonnements & paiement ClicToPay.
 * RBAC : checkout / mySubscription = SCHOOL_ADMIN + SUPER_ADMIN.
 * return / callback = publics (re-vérifiés côté serveur via getOrderStatus).
 */
@ApiTags('payments')
@Controller()
export class PaymentsController {
  constructor(
    private readonly service: PaymentsService,
    private readonly subscriptions: SubscriptionsService,
  ) {}

  @Get('payments/plans')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'List active subscription plans' })
  @ApiResponse({ status: 200, type: [SubscriptionPlanDto] })
  listPlans(): Promise<SubscriptionPlanDto[]> {
    return this.service.listPlans();
  }

  @Post('payments/checkout')
  // Starting a payment creates a transaction + draft subscription row, so cap
  // it tightly to prevent row-spam / accidental double submits.
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @HttpCode(HttpStatus.CREATED)
  @ApiBearerAuth('access-token')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({
    summary: 'Start a subscription payment → returns the gateway redirect URL',
    description:
      'For the pupils of today. 403 DEMO_NO_PAYMENT in a demo school, 503 PAYMENTS_NOT_CONFIGURED until the bank is set up, 502 PAYMENT_GATEWAY_FAILED when it does not answer: nothing is written.',
  })
  @ApiResponse({ status: 201, type: CheckoutResponseDto })
  checkout(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CheckoutDto,
    @Req() req: Request,
  ): Promise<CheckoutResponseDto> {
    return this.service.checkout(dto.planCode, user, getRequestMeta(req));
  }

  @Get('subscriptions/me')
  @ApiBearerAuth('access-token')
  @Roles(UserRole.SCHOOL_ADMIN, UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'The plan that is running, or else the last one that ran' })
  @ApiResponse({ status: 200, type: SubscriptionResponseDto })
  mySubscription(@CurrentUser() user: AuthenticatedUser): Promise<SubscriptionResponseDto> {
    return this.subscriptions.mine(user);
  }

  @Public()
  @Get('payments/return')
  // Public + triggers a gateway round-trip; bound to curb enumeration / DoS
  // amplification while leaving room for legitimate browser refreshes.
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: 'Browser return — re-verifies the payment server-side' })
  @ApiResponse({ status: 200, type: PaymentReturnResponseDto })
  handleReturn(@Query('orderNumber') orderNumber: string): Promise<PaymentReturnResponseDto> {
    return this.service.handleReturn(orderNumber);
  }

  @Public()
  @Get('payments/callback')
  // Public S2S endpoint; ClicToPay may retry, so allow generous but bounded
  // traffic. Forged calls cannot mark a payment PAID (server re-verifies).
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'ClicToPay S2S callback (verified via getOrderStatus)',
    description: '200 acknowledges it. 503 when it could not be verified: the bank calls again.',
  })
  async handleCallback(@Query('orderNumber') orderNumber?: string): Promise<{ ok: true }> {
    await this.service.handleCallback(orderNumber);
    return { ok: true };
  }
}
