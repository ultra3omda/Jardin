import { useTranslations } from 'next-intl';

import type { DashboardAnnouncement } from '@/lib/api/dashboard';

import { NothingYet, Panel } from './panel';

/** The last announcements made to the person who reads them. */
export function AnnouncementsPanel({ announcements }: { announcements: DashboardAnnouncement[] }) {
  const t = useTranslations('home.announcements');
  return (
    <Panel title={t('title')} link={{ label: t('view'), href: '/announcements' }}>
      {announcements.length === 0 ? (
        <NothingYet>{t('none')}</NothingYet>
      ) : (
        <ul className="space-y-2 text-sm">
          {announcements.map(({ title, date }, index) => (
            <li
              key={index}
              className="flex items-center justify-between gap-3 border-b border-slate-50 py-2"
            >
              <span dir="auto" className="min-w-0 break-words text-ink-900">
                {title}
              </span>
              {/* Already written by the API: reading it again as a date breaks on Safari. */}
              <span className="shrink-0 text-xs text-ink-500">{date}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
