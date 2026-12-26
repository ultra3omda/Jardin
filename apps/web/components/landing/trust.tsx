import { useTranslations } from 'next-intl';
import { DatabaseBackup, KeyRound, Server, Shield, type LucideIcon } from 'lucide-react';

import { Section } from './atoms/section';
import { SECTION_TITLE } from './section-heading';

interface Item {
  key: 'isolation' | 'access' | 'hosting' | 'backups';
  icon: LucideIcon;
}

const ITEMS: ReadonlyArray<Item> = [
  { key: 'isolation', icon: Shield },
  { key: 'access', icon: KeyRound },
  { key: 'hosting', icon: Server },
  { key: 'backups', icon: DatabaseBackup },
];

export function Trust() {
  const t = useTranslations('landing.trust');
  return (
    <Section className="border-t border-hairline">
      <h2 className={`text-center ${SECTION_TITLE}`}>{t('title')}</h2>
      <div className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {ITEMS.map(({ key, icon: Icon }) => (
          <div key={key} className="flex flex-col">
            <div className="flex h-11 w-11 items-center justify-center rounded-md bg-sunken text-foreground">
              <Icon className="h-5 w-5" aria-hidden />
            </div>
            <h3 className="mt-5 text-lg font-semibold text-foreground">
              {t(`items.${key}.title`)}
            </h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {t(`items.${key}.description`)}
            </p>
          </div>
        ))}
      </div>
    </Section>
  );
}
