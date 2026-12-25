import { useTranslations } from 'next-intl';

import { CountUp } from './atoms/count-up';
import { Section } from './atoms/section';
import { EXAMPLE_KPIS, EXAMPLE_TO_DO } from './example-school';

const ANNOUNCEMENTS = ['meeting', 'trip'] as const;

/** Preview of the dashboard of a school, with the panels and labels of the real one. */
export function DashboardMockup() {
  const t = useTranslations('landing.dashboardMockup');

  return (
    <Section alt>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className="font-display text-3xl font-medium tracking-tight text-ink sm:text-4xl">
          {t('title')}
        </h2>
        <p className="mt-4 text-lg text-ink-muted">{t('subtitle')}</p>
      </div>

      <div
        className="relative mx-auto mt-14 max-w-5xl rounded-2xl border border-paper-edge bg-paper shadow-xl"
        style={{
          background:
            'linear-gradient(180deg, oklch(var(--paper)) 0%, oklch(var(--teal-deep) / 0.04) 100%)',
        }}
      >
        <div className="flex items-center gap-2 border-b border-paper-edge px-4 py-3">
          <span className="h-3 w-3 rounded-full bg-terracotta/60" />
          <span className="h-3 w-3 rounded-full bg-ochre/60" />
          <span className="h-3 w-3 rounded-full bg-olive/60" />
          <span className="ms-4 text-xs text-ink-faded">{t('school')}</span>
        </div>

        <div className="p-6 sm:p-10">
          <p className="font-display text-2xl text-ink">{t('heading')}</p>

          <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
            {EXAMPLE_KPIS.map(({ key, value, suffix }) => (
              <div key={key} className="rounded-xl border border-paper-edge bg-paper p-5">
                <div className="font-mono text-3xl font-semibold text-terracotta">
                  <CountUp to={value} suffix={suffix} />
                </div>
                <div className="mt-1 text-sm text-ink-muted">{t(`kpis.${key}`)}</div>
              </div>
            ))}
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-2">
            <Panel
              title={t('toDo.title')}
              lines={[
                t('toDo.payments', EXAMPLE_TO_DO.payments),
                t('toDo.absences', EXAMPLE_TO_DO.absences),
              ]}
            />
            <Panel
              title={t('announcements.title')}
              lines={ANNOUNCEMENTS.map((key) => t(`announcements.${key}`))}
            />
          </div>
        </div>
      </div>
    </Section>
  );
}

function Panel({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div>
      <h3 className="font-display text-lg font-semibold text-ink">{title}</h3>
      <ul className="mt-4 space-y-2">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-3 text-ink-muted">
            <span
              aria-hidden
              className="mt-2 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-terracotta"
            />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
