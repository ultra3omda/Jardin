import { dishesBesideCourses } from '@ecole-saas/shared';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import type { CanteenMenu } from '@/lib/api/canteen';
import { listOf } from '@/lib/i18n/punctuation';

const COURSES = ['starter', 'main', 'dessert', 'vegetarian'] as const;

/**
 * What a menu serves and contains. Allergens nobody wrote are said to be missing:
 * a blank would look like a menu without any.
 */
export function MenuContents({ menu }: { menu: CanteenMenu }) {
  const { t } = useTranslation();
  const dishes = listOf(dishesBesideCourses(menu));
  return (
    <View style={{ gap: 4 }}>
      {COURSES.map((course) => {
        const served = menu[course];
        return served ? (
          <Line key={course} label={t(`canteen.courses.${course}`)} value={served} />
        ) : null;
      })}
      {dishes ? <Line label={t('canteen.courses.dishes')} value={dishes} /> : null}
      <Line
        label={t('canteen.courses.allergens')}
        value={listOf(menu.allergens) || t('canteen.allergensUnknown')}
      />
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row' }}>
      <Text style={{ fontSize: 12, fontWeight: '600', color: colors.ink[500], width: 88 }}>
        {label}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[700], flex: 1 }}>{value}</Text>
    </View>
  );
}
