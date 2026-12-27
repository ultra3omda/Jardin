import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, StatusChip, Text, type StatusRole } from '@klasso/ui-mobile';
import type { ImportRemark, ImportResult } from '@/lib/api/imports';

type Verdict = 'error' | 'notice' | 'leftAside';

export interface LineSaid extends ImportRemark {
  verdict: Verdict;
}

/** A line to correct needs an action, a remark is something to know, a line left aside has no follow-up. */
const MEANING: Record<Verdict, StatusRole> = {
  error: 'negative',
  notice: 'info',
  leftAside: 'neutral',
};

/** The lines to correct first, then the others, as they come in the file. */
export function linesOf({ errors, notices, skipped = [] }: ImportResult): LineSaid[] {
  const saidOf = (verdict: Verdict) => (remark: ImportRemark) => ({ ...remark, verdict });
  const inOrder = (a: LineSaid, b: LineSaid) => a.row - b.row;
  const others = [...notices.map(saidOf('notice')), ...skipped.map(saidOf('leftAside'))];
  return [...errors.map(saidOf('error')).sort(inOrder), ...others.sort(inOrder)];
}

export function LineRemark({ line: { row, message, verdict } }: { line: LineSaid }) {
  const { t } = useTranslation();
  return (
    <Card style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
        <Text variant="hintStrong" style={{ flexGrow: 1 }}>
          {t('imports.lineNumber', { row })}
        </Text>
        <StatusChip role={MEANING[verdict]} label={t(`imports.verdicts.${verdict}`)} />
      </View>
      <Text variant="hint">{message}</Text>
    </Card>
  );
}
