import type { ReactNode } from 'react';

import { MOODS } from '@/components/journal/choices';
import { formatDay } from '@/lib/api/classroom';
import type { DailyLog } from '@/lib/api/journal';

/** Until the storage has a public address, a photo is stored under a name no browser can open. */
const WEB_ADDRESS = /^https?:\/\//;

/** The day of one child, as their parents read it too. */
export function JournalCard({ entry, actions }: { entry: DailyLog; actions?: ReactNode }) {
  const mood = entry.mood ? MOODS[entry.mood] : null;
  const facts = [
    { label: 'Repas', value: entry.meals },
    { label: 'Sieste', value: entry.nap },
    { label: 'Toilettes', value: entry.bathroom },
    { label: 'Activités', value: entry.activitiesNote },
  ].filter(({ value }) => value);

  return (
    <article
      aria-label={entry.studentName}
      className="flex flex-col gap-3 rounded-xl border bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-sm font-semibold text-navy-900">{entry.studentName}</h3>
        {mood && (
          <span
            className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${mood.tone}`}
          >
            <span aria-hidden="true">{mood.emoji}</span> {mood.label}
          </span>
        )}
      </div>
      <JournalPhoto entry={entry} />
      {facts.length > 0 && (
        <dl className="space-y-1 text-sm text-ink-700">
          {facts.map(({ label, value }) => (
            <div key={label} className="flex gap-1.5">
              <dt className="shrink-0 font-medium text-navy-700">{label} :</dt>
              <dd className="min-w-0 whitespace-pre-line break-words">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      {entry.generalNote && (
        <p className="whitespace-pre-line break-words text-sm text-ink-700">{entry.generalNote}</p>
      )}
      {actions && <div className="mt-auto flex gap-2 border-t pt-3">{actions}</div>}
    </article>
  );
}

function JournalPhoto({ entry: { photoUrl, studentName, date } }: { entry: DailyLog }) {
  if (!photoUrl || !WEB_ADDRESS.test(photoUrl)) return null;
  return (
    // The full picture opens on its own, where it can be enlarged and kept.
    <a
      href={photoUrl}
      target="_blank"
      rel="noreferrer"
      className="block overflow-hidden rounded-lg"
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
      <img
        src={photoUrl}
        alt={`Photo de ${studentName}, ${formatDay(date, 'full')}`}
        loading="lazy"
        className="aspect-[4/3] w-full bg-paper-100 object-cover"
      />
    </a>
  );
}
