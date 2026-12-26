import { useTranslation } from 'react-i18next';
import { View, type ViewStyle } from 'react-native';

import { Icon, Text, type IconName, type TextTone } from '@klasso/ui-mobile';
import type { AllergySource, AllergyWarning, DeclaredAllergy, Meal } from '@/lib/api/canteen';
import { listOf } from '@/lib/i18n/punctuation';

/** What the school wrote there: a restriction is not read as an allergy. */
const WRITTEN_AS: Record<AllergySource, 'allergy' | 'restriction'> = {
  MEAL_PLAN: 'allergy',
  HEALTH_RECORD: 'allergy',
  DIETARY_RESTRICTIONS: 'restriction',
};

function saysTheSame(one: DeclaredAllergy, other: DeclaredAllergy): boolean {
  return (
    WRITTEN_AS[one.source] === WRITTEN_AS[other.source] &&
    one.text.localeCompare(other.text, 'fr', { sensitivity: 'base' }) === 0
  );
}

/** Each allergy once, with every place where it was written. */
function gather(allergies: DeclaredAllergy[]) {
  return allergies
    .filter((allergy, i) => allergies.findIndex((other) => saysTheSame(other, allergy)) === i)
    .map((allergy) => ({
      kind: WRITTEN_AS[allergy.source],
      text: allergy.text,
      sources: allergies.filter((other) => saysTheSame(other, allergy)).map(({ source }) => source),
    }));
}

/** An allergy needs an action: a shape and a word say so, as its colour does. */
const SAID_AS: Record<'allergy' | 'restriction', TextTone> = {
  allergy: 'negative',
  restriction: 'default',
};

const LINE: ViewStyle = { flexDirection: 'row', alignItems: 'flex-start', gap: 8 };
/** Beside the first line of a hint, which is 20 high. */
const MARK = { size: 16, style: { marginTop: 2 } } as const;

function Marked({ icon, tone, children }: { icon: IconName; tone: TextTone; children: string }) {
  return (
    <View style={LINE}>
      <Icon name={icon} tone={tone} {...MARK} />
      <Text variant="hint" style={{ flex: 1 }}>
        {children}
      </Text>
    </View>
  );
}

/** What the kitchen must know of the child who eats this meal. */
export function PupilDiet({ meal }: { meal: Meal }) {
  const { t } = useTranslation();
  const regime = t(`canteen.regimes.${meal.regime}`);
  return (
    <View style={{ gap: 4 }}>
      {/* A diet is a category: an icon and its word, never a colour. */}
      <Marked icon="meal" tone="muted">
        {meal.dietNotes ? t('common.labelled', { label: regime, value: meal.dietNotes }) : regime}
      </Marked>
      {gather(meal.allergies).map(({ kind, text, sources }) => (
        <View key={kind + text} style={LINE}>
          <Icon name="alert" tone={SAID_AS[kind]} {...MARK} />
          <Text variant="hint" style={{ flex: 1 }}>
            <Text variant="hintStrong" tone={SAID_AS[kind]}>
              {t('common.colon', { label: t(`canteen.${kind}`) })}
            </Text>{' '}
            {text} ({listOf(sources.map((source) => t(`canteen.places.${source}`)))})
          </Text>
        </View>
      ))}
    </View>
  );
}

/**
 * "Couscous royal (amandes), Gâteau aux noix": what a dish contains when its name does not say
 * it. Once, even when it goes against an allergy and a restriction.
 */
export function dishesToCheck(warnings: AllergyWarning[]): string {
  const dishes = warnings.map(({ dish, contains }) =>
    contains === dish ? dish : `${dish} (${contains})`,
  );
  return listOf([...new Set(dishes)]);
}

/** The dishes of the day the child may be allergic to; nothing once the meal is cancelled. */
export function DishesToCheck({ meal }: { meal: Meal }) {
  const { t } = useTranslation();
  if (meal.status === 'CANCELLED' || meal.warnings.length === 0) return null;
  return (
    <View style={LINE}>
      <Icon name="alert" tone="negative" {...MARK} />
      <Text variant="hintStrong" tone="negative" style={{ flex: 1 }}>
        {t('canteen.toCheck', { dishes: dishesToCheck(meal.warnings) })}
      </Text>
    </View>
  );
}
