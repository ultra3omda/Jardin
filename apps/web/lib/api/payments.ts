'use client';

import { useQuery } from '@tanstack/react-query';

import { useAuthStore } from '@/lib/auth/use-auth-store';

import { apiGet } from './http';
import { withQuery } from './query-string';

/** What a school pays Klasso: its subscription, and the payments made to the bank. */
export const SUBSCRIPTION_KEY = ['subscription'] as const;

export type OrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';

/** `null` everywhere for a school that never had a plan. */
export interface Subscription {
  id: string | null;
  planCode: string | null;
  planName: string | null;
  /** `PAST_DUE`: its time is over. */
  status: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED' | null;
  currentPeriodEnd: string | null;
}

/** Has the API ask the bank what became of a payment. */
export function useOrder(orderNumber: string | undefined) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: [...SUBSCRIPTION_KEY, 'order', orderNumber],
    queryFn: () =>
      apiGet<{ status: OrderStatus }>(
        withQuery('/api/payments/return', { orderNumber }),
        token as string,
      ),
    enabled: Boolean(token && orderNumber),
  });
}

interface AfterOrder {
  /** Read again when it changes: a payment that went through changes the plan. */
  order: OrderStatus | undefined;
  /** False while the bank is asked: until then the API answers the plan of before. */
  enabled: boolean;
}

export function useSubscription({ order, enabled }: AfterOrder) {
  const token = useAuthStore((s) => s.accessToken);
  return useQuery({
    queryKey: [...SUBSCRIPTION_KEY, 'mine', order ?? null],
    queryFn: () => apiGet<Subscription>('/api/subscriptions/me', token as string),
    enabled: Boolean(token) && enabled,
  });
}
