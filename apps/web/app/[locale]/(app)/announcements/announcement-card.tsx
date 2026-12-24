import { CalendarClock, FileText } from 'lucide-react';
import type { ReactNode } from 'react';

import { LongText } from '@/components/ui/long-text';
import { AUDIENCE_LABELS, isPlanned, type Announcement } from '@/lib/api/announcements';
import { useSchoolClock } from '@/lib/api/school-clock';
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
  const clock = useSchoolClock();
  const { title, body, audience, kind, attachmentUrl, authorName, publishAt } = announcement;
  const planned = isPlanned(announcement);
  return (
    <article className="flex flex-col gap-3 rounded-lg border bg-card p-5 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {planned && (
            <Badge className="bg-ambre-100 text-ambre-700">
              <CalendarClock className="h-3.5 w-3.5" aria-hidden="true" />
              Programmée
            </Badge>
          )}
          <Badge className="bg-navy-50 text-navy-700">
            <span className="sr-only">Destinataires : </span>
            <span>{AUDIENCE_LABELS[audience]}</span>
          </Badge>
          {kind === 'CIRCULAIRE' && (
            <Badge className="border border-navy-300 text-navy-700">Circulaire</Badge>
          )}
        </div>
        {onEdit && onDelete && (
          <div className="flex shrink-0 gap-3 text-sm font-medium">
            <button type="button" onClick={onEdit} className="text-ink-700 hover:underline">
              Modifier <span className="sr-only">« {title} »</span>
            </button>
            <button type="button" onClick={onDelete} className="text-destructive hover:underline">
              Supprimer <span className="sr-only">« {title} »</span>
            </button>
          </div>
        )}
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
          className="inline-flex w-fit items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-muted"
        >
          <FileText className="h-4 w-4" aria-hidden="true" />
          Ouvrir le document <span className="sr-only">de « {title} » (PDF, nouvel onglet)</span>
        </a>
      )}
      <p className="flex flex-wrap justify-between gap-x-4 text-xs text-ink-500">
        <span>{authorName}</span>
        <span>
          {planned && 'Pour le '}
          <time dir="auto" dateTime={publishAt}>
            {clock.show(publishAt)}
          </time>
        </span>
      </p>
    </article>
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
