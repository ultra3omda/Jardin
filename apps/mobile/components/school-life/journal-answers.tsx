import { useTranslation } from 'react-i18next';
import { Pressable, Text, View } from 'react-native';

import type { UsualMeal, UsualNap } from '@ecole-saas/shared';
import { colors, radius } from '@klasso/ui-mobile';
import type { ChildMood } from '@/lib/api/journal';
import i18n from '@/lib/i18n';
import type journalTexts from '@/lib/i18n/locales/fr/journal.json';

export const MOOD_EMOJIS: Record<ChildMood, string> = {
  HAPPY: '😊',
  CALM: '😌',
  TIRED: '😴',
  UPSET: '😟',
  SICK: '🤒',
};

export type AnswerField = 'meals' | 'nap' | 'mood';

type UsualWords = keyof (typeof journalTexts)['usual'];

/** A meal and a nap are free texts: the usual ones are stored in French, and read in any language. */
const USUAL_MEALS: Record<UsualMeal, UsualWords> = {
  'Tout mangé': 'ateAll',
  'La moitié': 'ateHalf',
  'Un peu': 'ateLittle',
  "N'a pas mangé": 'ateNothing',
};
const USUAL_NAPS: Record<UsualNap, UsualWords> = {
  "N'a pas dormi": 'noNap',
  '30 min': 'halfHour',
  '1 h': 'oneHour',
  '1 h 30': 'oneHourHalf',
  '2 h': 'twoHours',
  'Plus de 2 h': 'longer',
};
const USUAL: Record<AnswerField, Record<string, unknown>> = {
  meals: USUAL_MEALS,
  nap: USUAL_NAPS,
  mood: MOOD_EMOJIS,
};

/** What an answer reads as; what was typed in other words is shown as it is. */
export function wordsOf(field: AnswerField, value: string): string {
  if (!Object.keys(USUAL[field]).includes(value)) return value;
  if (field === 'mood') {
    const mood = value as ChildMood;
    return `${MOOD_EMOJIS[mood]} ${i18n.t(`journal.moods.${mood}`)}`;
  }
  const words = field === 'meals' ? USUAL_MEALS[value as UsualMeal] : USUAL_NAPS[value as UsualNap];
  return i18n.t(`journal.usual.${words}`);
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
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {answers.map((answer) => {
          const isChosen = answer === value;
          const words = wordsOf(field, answer);
          return (
            <Pressable
              key={answer}
              onPress={() => onChange(isChosen ? '' : answer)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={t('common.labelled', { label: name, value: words })}
              aria-checked={isChosen}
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
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
