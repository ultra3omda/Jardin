import { useMemo, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { UiTextsProvider, type UiTexts } from '@klasso/ui-mobile';

import { WEEK_DAYS } from '@/lib/school/week-days';

/** Gives the shared components their few words in the language chosen. */
export function TranslatedUi({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const texts = useMemo<UiTexts>(
    () => ({
      cancel: t('common.cancel'),
      close: t('common.close'),
      confirm: t('common.confirm'),
      retry: t('common.retry'),
      choose: t('common.choose'),
      search: t('common.search'),
      searchInList: t('common.searchInList'),
      noResult: t('common.noResult'),
      somethingWentWrong: t('common.somethingWentWrong'),
      closeQuestion: t('common.closeQuestion'),
      typedLost: t('common.typedLost'),
      closeWithoutSaving: t('common.closeWithoutSaving'),
      stay: t('common.stay'),
      hour: t('common.hour'),
      shortDays: WEEK_DAYS.map((day) => t(`common.shortDays.${day}`)),
    }),
    [t],
  );
  return <UiTextsProvider value={texts}>{children}</UiTextsProvider>;
}
