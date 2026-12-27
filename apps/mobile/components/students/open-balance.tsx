import { RADIUS_PX } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Choice, Icon, Text, semantic, useTheme } from '@klasso/ui-mobile';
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
  if (upcoming === 0) {
    return (
      <View style={{ gap: 12, paddingBottom: 12 }}>
        <Text>{t('students.leaving.owesDue', amounts)}</Text>
        <Text>{t('students.leaving.stays')}</Text>
      </View>
    );
  }
  return (
    <View style={{ gap: 12, paddingBottom: 12 }}>
      <Text>
        {t(due === 0 ? 'students.leaving.owesUpcoming' : 'students.leaving.owes', amounts)}
      </Text>
      <Text variant="cardTitle">{t('students.leaving.whatOfIt')}</Text>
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
        padding: 16,
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderColor: isChosen ? theme.primary : semantic.control,
        backgroundColor: isChosen ? theme.primaryTint : semantic.card,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="cardTitle" tone={isChosen ? 'action' : 'default'}>
          {label}
        </Text>
        <Text variant="hint" tone="muted">
          {explanation}
        </Text>
      </View>
      {isChosen ? <Icon name="check" tone="action" /> : null}
    </Choice>
  );
}
