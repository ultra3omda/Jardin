import { RADIUS_PX, TOUCH_TARGET_PX, whose } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { TextInput, View } from 'react-native';

import { Text, semantic, statusColors, textVariants } from '@klasso/ui-mobile';
import { cleanMark, pupilName, scoreText } from '@/lib/grades/marks';
import type { MarkEntryRow } from '@/lib/grades/use-mark-entry';
import { isLayoutRtl } from '@/lib/i18n';

interface MarkLineProps {
  row: MarkEntryRow;
  maxScore: number;
  canEdit: boolean;
  onType: (text: string) => void;
}

/** A row a teacher fills in standing up (MASTER.md § 3). */
const ROW_HEIGHT = 56;
/** Room for « 19,75 ». */
const FIELD_WIDTH = 72;
const { fontFamily, fontSize } = textVariants.cardTitle;

/** One pupil of the sheet: their mark, and why it is not saved when it is not. */
export function MarkLine({ row, maxScore, canEdit, onType }: MarkLineProps) {
  const { t } = useTranslation();
  const { pupil, saved, message } = row;
  return (
    <View
      style={{
        justifyContent: 'center',
        minHeight: ROW_HEIGHT,
        backgroundColor: semantic.card,
        borderRadius: RADIUS_PX.container,
        borderWidth: 1,
        // A mark that was refused: its line is outlined, and says why under the name.
        borderColor: message ? statusColors.negative.fg : semantic.hairline,
        paddingVertical: 4,
        paddingHorizontal: 12,
        marginBottom: 8,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <View style={{ flex: 1 }}>
          <Text>{pupilName(pupil)}</Text>
          {pupil.leftClass ? (
            <Text variant="hint" tone="muted">
              {t('marks.leftClass')}
            </Text>
          ) : null}
        </View>
        {canEdit ? (
          <MarkField row={row} maxScore={maxScore} onType={onType} />
        ) : (
          // In ink, whatever the mark.
          <Text variant="cardTitle">
            {saved === null ? '—' : `${scoreText(saved)}/${scoreText(maxScore)}`}
          </Text>
        )}
      </View>
      {message ? (
        <Text
          variant="hint"
          tone="negative"
          accessibilityLiveRegion="polite"
          style={{ marginVertical: 4 }}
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
        placeholderTextColor={semantic.textMuted}
        accessibilityLabel={t('marks.ofPupil', whose(`${pupil.firstName} ${pupil.lastName}`))}
        accessibilityHint={message ?? undefined}
        style={{
          width: FIELD_WIDTH,
          minHeight: TOUCH_TARGET_PX.mobile,
          borderWidth: 1,
          borderColor: message ? statusColors.negative.fg : semantic.control,
          borderRadius: RADIUS_PX.control,
          backgroundColor: semantic.card,
          textAlign: 'center',
          fontFamily,
          fontSize,
          fontVariant: ['tabular-nums'],
          color: semantic.text,
        }}
      />
      <Text variant="hint" tone="muted">
        /{scoreText(maxScore)}
      </Text>
    </View>
  );
}
