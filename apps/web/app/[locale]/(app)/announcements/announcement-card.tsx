import { FileText, Megaphone, Users, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { LongText } from '@/components/ui/long-text';
import { StatusChip } from '@/components/ui/status-chip';
import { isPlanned, type Announcement } from '@/lib/api/announcements';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

/** Anything else stored there, such as a script, must not open under the reader's click. */
const WEB_ADDRESS = /^https?:\/\//;

interface Props {
  announcement: Announcement;
  /** Both for those who may change it, none for the others. */
  onEdit?: () => void;
  onDelete?: () => void;
}

/**
 * One announcement, as a line of the list: what it is (a circular has the icon of a document),
 * its title, the beginning of its text, then who wrote it, when, and for whom in plain words.
 */
export function AnnouncementCard({ announcement, onEdit, onDelete }: Props): JSX.Element {
  const t = useSchoolTexts('announcements');
  const { title, body, attachmentUrl, kind } = announcement;
  const isCircular = kind === 'CIRCULAIRE';
  const KindIcon = isCircular ? FileText : Megaphone;
  return (
    <article className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 p-4 sm:p-5">
      <span
        aria-hidden="true"
        className="flex h-10 w-10 items-center justify-center rounded-md bg-sunken text-muted-foreground"
      >
        <KindIcon className="h-5 w-5" />
      </span>
      {/* The buttons come right after the title, as they are read: at the end of its line. */}
      <div className="flex min-h-10 flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
          <h2
            dir="auto"
            className="min-w-0 break-words text-base font-semibold leading-6 text-foreground"
          >
            {title}
          </h2>
          {isPlanned(announcement) && <StatusChip role="info">{t('planned')}</StatusChip>}
        </div>
        {onEdit && onDelete && <Actions title={title} onEdit={onEdit} onDelete={onDelete} />}
      </div>
      <div className="col-start-2 min-w-0 space-y-2">
        <LongText text={body} about={title} className="text-base leading-6 text-muted-foreground" />
        {attachmentUrl && WEB_ADDRESS.test(attachmentUrl) && (
          <Button asChild variant="outline" className="w-fit">
            <a
              href={attachmentUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={t('openDocumentOf', { title })}
            >
              <FileText className="h-4 w-4" aria-hidden="true" />
              {t('openDocument')}
            </a>
          </Button>
        )}
        <Facts announcement={announcement} />
      </div>
    </article>
  );
}

/** Who wrote it and when, then what it is and who reads it: categories, on a sunken ground. */
function Facts({ announcement }: Pick<Props, 'announcement'>): JSX.Element {
  const t = useSchoolTexts('announcements');
  const tCommon = useTranslations('common');
  const { audience, kind, authorName, publishAt } = announcement;
  const moment = useFormats().moment(publishAt);
  const inOrder = (chunks: ReactNode) => (
    <time dir="auto" dateTime={publishAt} className="tabular-nums">
      {chunks}
    </time>
  );
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-sm text-muted-foreground">
      <span>{authorName}</span>
      <span>
        {isPlanned(announcement)
          ? t.rich('plannedFor', { moment, when: inOrder })
          : inOrder(moment)}
      </span>
      <Category icon={Users}>
        <span className="sr-only">{tCommon('label', { label: t('readers') })} </span>
        <span>{t(`audiences.${audience}`)}</span>
      </Category>
      {kind === 'CIRCULAIRE' && (
        <Category icon={FileText}>
          <span>{t('circular')}</span>
        </Category>
      )}
    </p>
  );
}

/** A category is not a status: an icon and a word, without a colour of its own. */
function Category({ icon: Icon, children }: { icon: LucideIcon; children: ReactNode }) {
  return (
    <span className="inline-flex min-h-6 items-center gap-1.5 rounded-full bg-sunken pe-2.5 ps-2 text-xs font-semibold text-muted-foreground">
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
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
    <div className="flex shrink-0 gap-1">
      <Button
        type="button"
        variant="ghost"
        aria-label={t('labelled', { label: t('edit'), value: title })}
        onClick={onEdit}
      >
        {t('edit')}
      </Button>
      <Button
        type="button"
        variant="ghost"
        aria-label={t('labelled', { label: t('delete'), value: title })}
        onClick={onDelete}
        className="text-negative"
      >
        {t('delete')}
      </Button>
    </div>
  );
}
