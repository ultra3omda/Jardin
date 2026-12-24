import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { KpiCard } from '@klasso/ui-mobile';
import { HALF_OF_LINE } from './figure-card';

const WHOLE_LINE = { width: '100%' } as const;

type PlainFigureProps = Pick<
  ComponentProps<typeof KpiCard>,
  'label' | 'value' | 'variant' | 'icon'
> & {
  /** An amount is long: in half of a line, it would be cut in two. */
  isWide?: boolean;
};

/** One figure of Klasso itself, which opens nothing: heard as one thing, its name first. */
export function PlainFigure({ isWide = false, ...card }: PlainFigureProps) {
  const { t } = useTranslation();
  const { label, value } = card;
  return (
    <View
      accessible
      accessibilityLabel={t('common.labelled', { label, value })}
      style={isWide ? WHOLE_LINE : HALF_OF_LINE}
    >
      <KpiCard {...card} />
    </View>
  );
}
