import { useTranslations } from 'next-intl';

import { CountUp } from './atoms/count-up';
import { Section } from './atoms/section';
import { EXAMPLE_KPIS, EXAMPLE_TO_DO } from './example-school';
import { SECTION_INTRO, SECTION_TITLE } from './section-heading';

const ANNOUNCEMENTS = ['meeting', 'trip'] as const;

/**
 * Preview of the dashboard of a school, with the panels and labels of the real one, laid out
 * as it is: what is to be handled in a card, then the band of figures, then the rest on the paper.
 */
export function DashboardMockup() {
  const t = useTranslations('landing.dashboardMockup');

  return (
    <Section alt>
      <div className="mx-auto max-w-2xl text-center">
        <h2 className={SECTION_TITLE}>{t('title')}</h2>
        <p className={SECTION_INTRO}>{t('subtitle')}</p>
      </div>

      <div className="relative mx-auto mt-14 max-w-5xl overflow-hidden rounded-lg border border-hairline bg-page shadow-floating">
        <div className="flex items-center gap-2 border-b border-hairline bg-card px-4 py-3">
          {[0, 1, 2].map((dot) => (
            <span key={dot} aria-hidden className="h-3 w-3 rounded-full border border-control" />
          ))}
          <span className="ms-3 text-sm text-muted-foreground">{t('school')}</span>
        </div>

        <div className="space-y-8 p-6 sm:p-10">
          <p className="font-display text-2xl font-semibold text-foreground rtl:font-display-ar rtl:text-3xl">{t('heading')}</p>

          <div className="rounded-lg border border-hairline bg-card p-5">
            <Panel
              title={t('toDo.title')}
              lines={[
                t('toDo.payments', EXAMPLE_TO_DO.payments),
                t('toDo.absences', EXAMPLE_TO_DO.absences),
              ]}
            />
          </div>

          {/* One band for the figures: the hairlines show between the cells. */}
          <div className="grid grid-cols-2 gap-px overflow-hidden border-y border-hairline bg-hairline lg:grid-cols-4">
            {EXAMPLE_KPIS.map(({ key, value, suffix }) => (
              <div key={key} className="bg-page py-4 pe-4 ps-1">
                <div className="text-sm text-muted-foreground">{t(`kpis.${key}`)}</div>
                <div className="mt-1 text-3xl font-semibold text-foreground">
                  <CountUp to={value} suffix={suffix} />
                </div>
              </div>
            ))}
          </div>

          <Panel
            title={t('announcements.title')}
            lines={ANNOUNCEMENTS.map((key) => t(`announcements.${key}`))}
          />
        </div>
      </div>
    </Section>
  );
}

function Panel({ title, lines }: { title: string; lines: string[] }) {
  return (
    <div>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      <ul className="mt-3 space-y-2">
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-3 text-muted-foreground">
            <span aria-hidden className="mt-2.5 h-1.5 w-1.5 flex-shrink-0 rounded-full bg-control" />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
