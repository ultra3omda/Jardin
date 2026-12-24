import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors, fonts, radius } from '@klasso/ui-mobile';
import { StatusChip } from '@/components/school-life/status-chip';
import type { ImportRemark, ImportResult } from '@/lib/api/imports';

type Verdict = 'error' | 'notice' | 'leftAside';

export interface LineSaid extends ImportRemark {
  verdict: Verdict;
}

const COLOR: Record<Verdict, string> = {
  error: colors.danger,
  notice: colors.status.info500,
  leftAside: colors.ink[500],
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
    <View
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        padding: 12,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text
          style={{ flex: 1, fontSize: 14, fontFamily: fonts.bodySemibold, color: colors.ink[900] }}
        >
          {t('imports.lineNumber', { row })}
        </Text>
        <StatusChip label={t(`imports.verdicts.${verdict}`)} color={COLOR[verdict]} />
      </View>
      <Text
        style={{
          fontSize: 13,
          lineHeight: 19,
          fontFamily: fonts.body,
          color: colors.ink[700],
          marginTop: 4,
        }}
      >
        {message}
      </Text>
    </View>
  );
}
