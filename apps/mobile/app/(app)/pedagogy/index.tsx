import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, fonts, radius } from '@klasso/ui-mobile';
import { ChildrenMarks } from '@/components/grades/children-marks';
import { SchoolClasses, TaughtClasses } from '@/components/grades/class-averages';
import { Chevron } from '@/components/ui/chevron';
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
  const isKindergarten = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');
  const isStaffOfClasses = role === 'TEACHER' || role === 'SCHOOL_ADMIN';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: 32 }}
    >
      <Text
        style={{
          fontSize: 24,
          fontFamily: fonts.displayBold,
          color: colors.ink[900],
          marginBottom: 4,
        }}
        accessibilityRole="header"
      >
        {isKindergarten ? t('shell.tabs.life') : t('shell.tabs.pedagogy')}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 20 }}>
        {t(`pedagogy.overview.${overviewOf(role)}`)}
      </Text>

      {isStaffOfClasses ? (
        <>
          <HomeLink label={t('evaluations.manage')} to="/(app)/pedagogy/evaluations" />
          <HomeLink label={t('homework.manage')} to="/(app)/pedagogy/homework" />
        </>
      ) : null}

      {role === 'TEACHER' ? (
        <TaughtClasses title={isKindergarten ? t('pedagogy.myGroups') : t('classes.title')} />
      ) : null}
      {role === 'SCHOOL_ADMIN' ? <SchoolClasses /> : null}
      {!role || role === 'PARENT' ? <ChildrenMarks /> : null}
    </ScrollView>
  );
}

function HomeLink({ label, to }: { label: string; to: Href }) {
  return (
    <Pressable
      onPress={() => router.push(to)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: colors.ink[900],
        borderRadius: radius.lg,
        paddingVertical: 14,
        paddingHorizontal: 16,
        marginBottom: 20,
      }}
    >
      <Text style={{ color: colors.white, fontWeight: '700', fontSize: 14 }}>{label}</Text>
      <Chevron towards="next" color={colors.ambre[500]} />
    </Pressable>
  );
}
