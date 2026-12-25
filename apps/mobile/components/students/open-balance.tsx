import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Choice, colors, fonts, radius, useTheme } from '@klasso/ui-mobile';
import type { OpenBalance, OpenBalanceChoice } from '@/lib/api/students';
import { formatAmount } from '@/lib/school/money';

const CHOICES: readonly OpenBalanceChoice[] = ['cancel', 'keep'];

interface OpenBalanceQuestionProps {
  /** The pupil who leaves. */
  name: string;
  owed: OpenBalance;
  chosen: OpenBalanceChoice | null;
  onChoose: (choice: OpenBalanceChoice) => void;
}

/** What is due stays owed. What is not due yet may go with the pupil. */
export function OpenBalanceQuestion({ name, owed, chosen, onChoose }: OpenBalanceQuestionProps) {
  const { t } = useTranslation();
  const { due, upcoming } = owed;
  const amounts = { name, due: formatAmount(due), upcoming: formatAmount(upcoming) };
  const text = { fontSize: 15, lineHeight: 21, fontFamily: fonts.body, color: colors.ink[700] };
  if (upcoming === 0) {
    return (
      <View style={{ gap: 12, paddingBottom: 12 }}>
        <Text style={text}>{t('students.leaving.owesDue', amounts)}</Text>
        <Text style={text}>{t('students.leaving.stays')}</Text>
      </View>
    );
  }
  return (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <Text style={text}>
        {t(due === 0 ? 'students.leaving.owesUpcoming' : 'students.leaving.owes', amounts)}
      </Text>
      <Text style={{ ...text, fontFamily: fonts.bodySemibold, color: colors.ink[900] }}>
        {t('students.leaving.whatOfIt')}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('students.leaving.whatOfIt')}
        style={{ gap: 8 }}
      >
        {CHOICES.map((choice) => (
          <ExplainedChoice
            key={choice}
            label={t(`students.leaving.${choice}`)}
            explanation={t(`students.leaving.${choice}Text`)}
            isChosen={choice === chosen}
            onChoose={() => onChoose(choice)}
          />
        ))}
      </View>
    </View>
  );
}

interface ExplainedChoiceProps {
  label: string;
  /** What the answer changes. */
  explanation: string;
  isChosen: boolean;
  onChoose: () => void;
}

function ExplainedChoice({ label, explanation, isChosen, onChoose }: ExplainedChoiceProps) {
  const theme = useTheme();
  return (
    <Choice
      role="radio"
      isChosen={isChosen}
      onPress={onChoose}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: isChosen ? theme.primary : colors.line,
        backgroundColor: isChosen ? theme.primaryTint : colors.surface,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text
          style={{
            fontSize: 15,
            fontFamily: fonts.bodySemibold,
            color: isChosen ? theme.primaryText : colors.ink[900],
          }}
        >
          {label}
        </Text>
        <Text style={{ fontSize: 13, fontFamily: fonts.body, color: colors.ink[500] }}>
          {explanation}
        </Text>
      </View>
      {isChosen ? <Ionicons name="checkmark-circle" size={20} color={theme.primary} /> : null}
    </Choice>
  );
}
