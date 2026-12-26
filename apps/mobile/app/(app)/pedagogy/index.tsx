import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, ICON_SIZE, Icon, Text, semantic, type IconName } from '@klasso/ui-mobile';
import { ChildrenMarks } from '@/components/grades/children-marks';
import { SchoolClasses, TaughtClasses } from '@/components/grades/class-averages';
import { SectionHeading } from '@/components/ui/section-heading';
import { useAuthStore } from '@/lib/auth/store';
import type { UserRole } from '@/lib/auth/types';

/** The roles whose page has a subtitle of its own. */
const OVERVIEWS: readonly UserRole[] = ['TEACHER', 'PARENT', 'SCHOOL_ADMIN'];

type Overview = 'TEACHER' | 'PARENT' | 'SCHOOL_ADMIN' | 'OTHER';

function overviewOf(role: UserRole | undefined): Overview {
  return role && OVERVIEWS.includes(role) ? (role as Overview) : 'OTHER';
}

/** The way into marks and homework, with the averages the reader may see. */
export default function PedagogyScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useAuthStore((s) => s.user?.role);
  const isStaffOfClasses = role === 'TEACHER' || role === 'SCHOOL_ADMIN';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
    >
      <SectionHeading
        section="pedagogy"
        title={t('shell.tabs.pedagogy')}
        subtitle={t(`pedagogy.overview.${overviewOf(role)}`)}
      />

      {isStaffOfClasses ? (
        <View style={{ gap: 8, marginBottom: 32 }}>
          <HomeLink icon="edit" label={t('evaluations.manage')} to="/(app)/pedagogy/evaluations" />
          <HomeLink icon="book" label={t('homework.manage')} to="/(app)/pedagogy/homework" />
        </View>
      ) : null}

      {role === 'TEACHER' ? <TaughtClasses title={t('classes.title')} /> : null}
      {role === 'SCHOOL_ADMIN' ? <SchoolClasses /> : null}
      {!role || role === 'PARENT' ? <ChildrenMarks /> : null}
    </ScrollView>
  );
}

/** A way into a part of the section: a row that opens it. */
function HomeLink({ icon, label, to }: { icon: IconName; label: string; to: Href }) {
  return (
    <Card
      onPress={() => router.push(to)}
      accessibilityLabel={label}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}
    >
      <Icon name={icon} size={ICON_SIZE.button} tone="action" />
      <Text variant="cardTitle" style={{ flex: 1 }}>
        {label}
      </Text>
      <Icon name="forward" tone="muted" />
    </Card>
  );
}
