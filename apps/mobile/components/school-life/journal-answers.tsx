import { Pressable, Text, View } from 'react-native';

import { colors, radius } from '@klasso/ui-mobile';
import type { ChildMood } from '@/lib/api/journal';

export const MOODS: Record<ChildMood, { emoji: string; label: string }> = {
  HAPPY: { emoji: '😊', label: 'Joyeux' },
  CALM: { emoji: '😌', label: 'Calme' },
  TIRED: { emoji: '😴', label: 'Fatigué' },
  UPSET: { emoji: '😟', label: 'Contrarié' },
  SICK: { emoji: '🤒', label: 'Malade' },
};

export type AnswerField = 'meals' | 'nap' | 'mood';

const LABELS: Record<AnswerField, string> = { meals: 'Repas', nap: 'Sieste', mood: 'Humeur' };

const same = (words: string) => ({ value: words, words });

/**
 * The usual answers. A meal and a nap are free texts, stored as they are written
 * here: in the same words as on the web (apps/web/components/journal/choices.ts).
 */
const USUAL: Record<AnswerField, { value: string; words: string }[]> = {
  meals: ['Tout mangé', 'La moitié', 'Un peu', "N'a pas mangé"].map(same),
  nap: ["N'a pas dormi", '30 min', '1 h', '1 h 30', '2 h', 'Plus de 2 h'].map(same),
  mood: Object.entries(MOODS).map(([value, { emoji, label }]) => ({
    value,
    words: `${emoji} ${label}`,
  })),
};

/** What an answer reads as: a mood is stored under a code. */
export function wordsOf(field: AnswerField, value: string): string {
  return USUAL[field].find((usual) => usual.value === value)?.words ?? value;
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
  const usual = USUAL[field];
  // Written in a form in other words than the usual ones: shown, so that it is not overlooked.
  const isOther = value !== '' && !usual.some((answer) => answer.value === value);
  const answers = isOther ? [same(value), ...usual] : usual;
  const name = whom ? `${LABELS[field]} : ${whom}` : LABELS[field];

  return (
    <View style={{ marginBottom: 14 }}>
      {hasTitle ? (
        <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
          {LABELS[field]}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {answers.map((answer) => {
          const isChosen = answer.value === value;
          return (
            <Pressable
              key={answer.value}
              onPress={() => onChange(isChosen ? '' : answer.value)}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={`${name} : ${answer.words}`}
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
                {answer.words}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
