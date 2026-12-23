import { useTranslations } from 'next-intl';

import { CountUp } from './atoms/count-up';
import { Section } from './atoms/section';
import { MODULES } from './modules';

const ITEMS = [
  { key: 'modules', value: MODULES.length },
  // SCHOOL_ADMIN, TEACHER, STAFF and PARENT each have their own menu and rights.
  { key: 'roles', value: 4 },
  // The files that `apps/api/src/imports/registry` accepts.
  { key: 'imports', value: 10 },
] as const;

export function Stats() {
  const t = useTranslations('landing.stats.items');
  return (
    <Section alt>
      <div className="grid grid-cols-1 gap-12 text-center sm:grid-cols-3">
        {ITEMS.map(({ key, value }) => (
          <div key={key} className="flex flex-col items-center">
            <span className="font-mono text-5xl font-semibold text-terracotta sm:text-6xl">
              <CountUp to={value} />
            </span>
            <span className="mt-3 font-display text-lg font-medium text-ink">{t(`${key}.label`)}</span>
            <span className="mt-1 text-sm text-ink-faded">{t(`${key}.sublabel`)}</span>
          </div>
        ))}
      </div>
    </Section>
  );
}
