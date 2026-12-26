'use client';

import { useTranslations } from 'next-intl';

import type { AppNotification } from '@/lib/api/notifications';
import { addDays, useSchoolClock } from '@/lib/api/school-clock';
import { useFormats } from '@/lib/i18n/use-formats';

export interface NotificationDay {
  /** `YYYY-MM-DD`, by the clock of the school. */
  day: string;
  /** « Aujourd'hui », « Hier », then the day in full. */
  title: string;
  items: AppNotification[];
}

/** The notifications of a list under the day they came, in the order the list gives them. */
export function useNotificationDays(notifications: AppNotification[]): NotificationDay[] {
  const t = useTranslations('notifications');
  const { longDay } = useFormats();
  const clock = useSchoolClock();
  const today = clock.today();
  const titleOf = (day: string): string => {
    if (day === today) return t('today');
    return day === addDays(today, -1) ? t('yesterday') : longDay(day);
  };

  const days = new Map<string, AppNotification[]>();
  for (const notification of notifications) {
    const day = clock.toField(notification.createdAt).slice(0, today.length);
    days.set(day, [...(days.get(day) ?? []), notification]);
  }
  return Array.from(days, ([day, items]) => ({ day, title: titleOf(day), items }));
}
