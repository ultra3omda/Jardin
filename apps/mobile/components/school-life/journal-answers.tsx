import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { MEAL_TEXTS, NAP_TEXTS, type UsualMeal, type UsualNap } from '@ecole-saas/shared';
import { Choice, colors, radius } from '@klasso/ui-mobile';
import type { ChildMood } from '@/lib/api/journal';
import i18n from '@/lib/i18n';

export const MOOD_EMOJIS: Record<ChildMood, string> = {
  HAPPY: '😊',
  CALM: '😌',
  TIRED: '😴',
  UPSET: '😟',
  SICK: '🤒',
};

export type AnswerField = 'meals' | 'nap' | 'mood';

const USUAL: Record<AnswerField, Record<string, unknown>> = {
  meals: MEAL_TEXTS,
  nap: NAP_TEXTS,
  mood: MOOD_EMOJIS,
};

/** What an answer reads as; what was typed in other words is shown as it is. */
export function wordsOf(field: AnswerField, value: string): string {
  if (!Object.keys(USUAL[field]).includes(value)) return value;
  if (field === 'mood') {
    const mood = value as ChildMood;
    return `${MOOD_EMOJIS[mood]} ${i18n.t(`journal.moods.${mood}`)}`;
  }
  const words = field === 'meals' ? MEAL_TEXTS[value as UsualMeal] : NAP_TEXTS[value as UsualNap];
  return i18n.t(`journal.usual.${words}`);
}

/** What to store for what was typed in the words of the reader. */
export function storedOf(field: 'meals' | 'nap', typed: string): string {
  return Object.keys(USUAL[field]).find((usual) => wordsOf(field, usual) === typed.trim()) ?? typed;
}

interface AnswersProps {
  field: AnswerField;
  /** Who it is about, when several are on the screen. */
  of?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  /** Left out where a text field above already names them. */
  hasTitle?: boolean;
}

/** The usual answers of a field, one tap each. Tapping the chosen one takes it back. */
export function UsualAnswers({
  field,
  of: whom,
  value,
  onChange,
  disabled,
  hasTitle = true,
}: AnswersProps) {
  const { t } = useTranslation();
  const usual = Object.keys(USUAL[field]);
  // Written in a form in other words than the usual ones: shown, so that it is not overlooked.
  const isOther = value !== '' && !usual.includes(value);
  const answers = isOther ? [value, ...usual] : usual;
  const title = t(`journal.fields.${field}`);
  const name = whom ? t('common.labelled', { label: title, value: whom }) : title;

  return (
    <View style={{ marginBottom: 14 }}>
      {hasTitle ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
          {title}
        </Text>
      ) : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={name}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
      >
        {answers.map((answer) => {
          const isChosen = answer === value;
          const words = wordsOf(field, answer);
          return (
            <Choice
              key={answer}
              role="radio"
              isChosen={isChosen}
              onPress={() => onChange(isChosen ? '' : answer)}
              disabled={disabled}
              accessibilityLabel={t('common.labelled', { label: name, value: words })}
              style={{
                minHeight: 44,
                paddingHorizontal: 14,
                justifyContent: 'center',
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: isChosen ? colors.ambre[700] : colors.line,
                backgroundColor: isChosen ? colors.ambre[50] : colors.surface,
              }}
            >
              <Text
                style={{
                  fontSize: 14,
                  fontWeight: isChosen ? '700' : '500',
                  color: isChosen ? colors.ambre[700] : colors.ink[700],
                }}
              >
                {words}
              </Text>
            </Choice>
          );
        })}
      </View>
    </View>
  );
}
