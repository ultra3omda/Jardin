import { CalendarClock, FileText } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { LongText } from '@/components/ui/long-text';
import { isPlanned, type Announcement } from '@/lib/api/announcements';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { cn } from '@/lib/utils';

/** Anything else stored there, such as a script, must not open under the reader's click. */
const WEB_ADDRESS = /^https?:\/\//;

interface Props {
  announcement: Announcement;
  /** Both for those who may change it, none for the others. */
  onEdit?: () => void;
  onDelete?: () => void;
}

export function AnnouncementCard({ announcement, onEdit, onDelete }: Props): JSX.Element {
  const t = useSchoolTexts('announcements');
  const { title, body, attachmentUrl, authorName, publishAt } = announcement;
  const moment = useFormats().moment(publishAt);
  const inOrder = (chunks: ReactNode) => (
    <time dir="auto" dateTime={publishAt}>
      {chunks}
    </time>
  );
  return (
    <article className="flex flex-col gap-3 rounded-lg border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <Badges announcement={announcement} />
        {onEdit && onDelete && <Actions title={title} onEdit={onEdit} onDelete={onDelete} />}
      </div>
      <div className="min-w-0">
        <h2 dir="auto" className="break-words font-semibold leading-snug text-navy-900">
          {title}
        </h2>
        <LongText text={body} about={title} className="mt-1 text-sm leading-relaxed text-ink-500" />
      </div>
      {attachmentUrl && WEB_ADDRESS.test(attachmentUrl) && (
        <a
          href={attachmentUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={t('openDocumentOf', { title })}
          className="inline-flex w-fit items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-muted"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          {t('openDocument')}
        </a>
      )}
      <p className="flex flex-wrap justify-between gap-x-4 text-xs text-ink-500">
        <span>{authorName}</span>
        <span>
          {isPlanned(announcement)
            ? t.rich('plannedFor', { moment, when: inOrder })
            : inOrder(moment)}
        </span>
      </p>
    </article>
  );
}

function Badges({ announcement }: Pick<Props, 'announcement'>): JSX.Element {
  const t = useSchoolTexts('announcements');
  const tCommon = useTranslations('common');
  const { audience, kind } = announcement;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {isPlanned(announcement) && (
        <Badge className="bg-ambre-100 text-ambre-700">
          <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
          {t('planned')}
        </Badge>
      )}
      <Badge className="bg-navy-50 text-navy-700">
        <span className="sr-only">{tCommon('label', { label: t('readers') })} </span>
        <span>{t(`audiences.${audience}`)}</span>
      </Badge>
      {kind === 'CIRCULAIRE' && (
        <Badge className="border border-navy-300 text-navy-700">{t('circular')}</Badge>
      )}
    </div>
  );
}

function Badge({ className, children }: { className: string; children: ReactNode }): JSX.Element {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
        className,
      )}
    >
      {children}
    </span>
  );
}

interface ActionsProps {
  title: string;
  onEdit: () => void;
  onDelete: () => void;
}

function Actions({ title, onEdit, onDelete }: ActionsProps): JSX.Element {
  const t = useTranslations('common');
  return (
    <div className="flex shrink-0 gap-3 text-sm font-medium">
      <button
        type="button"
        aria-label={t('labelled', { label: t('edit'), value: title })}
        onClick={onEdit}
        className="text-ink-700 hover:underline"
      >
        {t('edit')}
      </button>
      <button
        type="button"
        aria-label={t('labelled', { label: t('delete'), value: title })}
        onClick={onDelete}
        className="text-destructive hover:underline"
      >
        {t('delete')}
      </button>
    </div>
  );
}
