import { useTranslation } from 'react-i18next';
import { Text, TextInput, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { colors, radius } from '@klasso/ui-mobile';
import { PROBLEM_TEXT } from '@/lib/grades/grade-tone';
import { cleanMark, pupilName, scoreText } from '@/lib/grades/marks';
import type { MarkEntryRow } from '@/lib/grades/use-mark-entry';
import { isLayoutRtl } from '@/lib/i18n';

interface MarkLineProps {
  row: MarkEntryRow;
  maxScore: number;
  canEdit: boolean;
  onType: (text: string) => void;
}

/** One pupil of the sheet: their mark, and why it is not saved when it is not. */
export function MarkLine({ row, maxScore, canEdit, onType }: MarkLineProps) {
  const { t } = useTranslation();
  const { pupil, saved, message } = row;
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: message ? colors.danger : colors.line,
        paddingVertical: 10,
        paddingHorizontal: 12,
        marginBottom: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 15, color: colors.ink[900] }}>{pupilName(pupil)}</Text>
          {pupil.leftClass ? (
            <Text style={{ fontSize: 12, color: colors.ink[500] }}>{t('marks.leftClass')}</Text>
          ) : null}
        </View>
        {canEdit ? (
          <MarkField row={row} maxScore={maxScore} onType={onType} />
        ) : (
          <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
            {saved === null ? '—' : `${scoreText(saved)}/${scoreText(maxScore)}`}
          </Text>
        )}
      </View>
      {message ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 12, color: PROBLEM_TEXT, marginTop: 6 }}
        >
          {message}
        </Text>
      ) : null}
    </View>
  );
}

function MarkField({ row, maxScore, onType }: Omit<MarkLineProps, 'canEdit'>) {
  const { t } = useTranslation();
  const { pupil, text, message } = row;
  return (
    <View
      style={{
        // « 12/20 » reads from left to right in Arabic too.
        flexDirection: isLayoutRtl() ? 'row-reverse' : 'row',
        alignItems: 'center',
        gap: 8,
      }}
    >
      <TextInput
        value={text}
        onChangeText={(typed) => onType(cleanMark(typed))}
        keyboardType="decimal-pad"
        placeholder="—"
        placeholderTextColor={colors.ink[500]}
        accessibilityLabel={t('marks.ofPupil', whose(`${pupil.firstName} ${pupil.lastName}`))}
        accessibilityHint={message ?? undefined}
        style={{
          width: 64,
          height: 44,
          borderWidth: 1,
          borderColor: message ? colors.danger : colors.line,
          borderRadius: radius.md,
          textAlign: 'center',
          fontSize: 15,
          fontWeight: '700',
          color: colors.ink[900],
        }}
      />
      <Text style={{ fontSize: 13, color: colors.ink[500] }}>/{scoreText(maxScore)}</Text>
    </View>
  );
}
