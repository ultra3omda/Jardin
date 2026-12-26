import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import {
  MEAL_TEXTS,
  NAP_TEXTS,
  RADIUS_PX,
  TOUCH_TARGET_PX,
  type UsualMeal,
  type UsualNap,
} from '@ecole-saas/shared';
import { Choice, Icon, Text, haptic, semantic, useTheme, type Theme } from '@klasso/ui-mobile';
import type { ChildMood } from '@/lib/api/journal';
import i18n from '@/lib/i18n';
import { MOOD_ICONS } from './day-stations';

export type AnswerField = 'meals' | 'nap' | 'mood';

const USUAL: Record<AnswerField, Record<string, unknown>> = {
  meals: MEAL_TEXTS,
  nap: NAP_TEXTS,
  mood: MOOD_ICONS,
};

/** What an answer reads as; what was typed in other words is shown as it is. */
export function wordsOf(field: AnswerField, value: string): string {
  if (!Object.keys(USUAL[field]).includes(value)) return value;
  if (field === 'mood') return i18n.t(`journal.moods.${value as ChildMood}`);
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

interface Look {
  border: string;
  background: string;
  tone: 'action' | 'default' | 'disabled';
}

/** Chosen in the colour of the school; what cannot be pressed says so by its colour. */
function lookOf(isChosen: boolean, disabled: boolean | undefined, theme: Theme): Look {
  if (isChosen) return { border: theme.primary, background: theme.primaryTint, tone: 'action' };
  if (disabled) return { border: semantic.hairline, background: semantic.sunken, tone: 'disabled' };
  return { border: semantic.control, background: semantic.card, tone: 'default' };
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
    <View style={{ marginBottom: 16 }}>
      {hasTitle ? (
        <Text variant="label" style={{ marginBottom: 4 }}>
          {title}
        </Text>
      ) : null}
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={name}
        style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}
      >
        {answers.map((answer) => (
          <Answer
            key={answer}
            field={field}
            answer={answer}
            name={name}
            isChosen={answer === value}
            disabled={disabled}
            onChange={onChange}
          />
        ))}
      </View>
    </View>
  );
}

interface AnswerProps extends Pick<AnswersProps, 'field' | 'disabled' | 'onChange'> {
  answer: string;
  /** The field, and who it is about. */
  name: string;
  isChosen: boolean;
}

function Answer({ field, answer, name, isChosen, disabled, onChange }: AnswerProps) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { border, background, tone } = lookOf(isChosen, disabled, theme);
  const words = wordsOf(field, answer);
  const mood = field === 'mood' && answer in MOOD_ICONS ? (answer as ChildMood) : null;

  function choose() {
    haptic('selection');
    onChange(isChosen ? '' : answer);
  }

  return (
    <Choice
      role="radio"
      isChosen={isChosen}
      onPress={choose}
      disabled={disabled}
      accessibilityLabel={t('common.labelled', { label: name, value: words })}
      style={{
        minHeight: TOUCH_TARGET_PX.mobile,
        paddingHorizontal: 16,
        paddingVertical: 8,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        borderRadius: RADIUS_PX.control,
        borderWidth: 1,
        borderColor: border,
        backgroundColor: background,
      }}
    >
      {mood ? <Icon name={MOOD_ICONS[mood]} tone={tone} /> : null}
      <Text variant={isChosen ? 'hintStrong' : 'hint'} tone={tone}>
        {words}
      </Text>
    </Choice>
  );
}
