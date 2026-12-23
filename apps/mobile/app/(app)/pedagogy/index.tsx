import { router } from 'expo-router';
import { Pressable, ScrollView, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius } from '@klasso/ui-mobile';
import { ChildrenMarks } from '@/components/grades/children-marks';
import { SchoolClasses, TaughtClasses } from '@/components/grades/class-averages';
import { useAuthStore } from '@/lib/auth/store';

export default function PedagogyScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const tenant = useAuthStore((s) => s.tenant);
  const isKG = tenant?.type === 'KINDERGARTEN';

  const title = isKG ? 'Vie scolaire' : 'Pédagogie';
  const subtitle =
    user?.role === 'TEACHER'
      ? 'Mes classes et notes'
      : user?.role === 'PARENT'
        ? 'Notes de mes enfants'
        : user?.role === 'SCHOOL_ADMIN'
          ? "Vue d'ensemble"
          : 'Résultats scolaires';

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
      >
        {title}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 20 }}>
        {subtitle}
      </Text>

      {(user?.role === 'TEACHER' || user?.role === 'SCHOOL_ADMIN') && (
        <Pressable
          onPress={() => router.push('/(app)/pedagogy/evaluations')}
          accessibilityRole="button"
          accessibilityLabel="Gérer les évaluations"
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
          <Text style={{ color: colors.white, fontWeight: '700', fontSize: 14 }}>
            Gérer les évaluations
          </Text>
          <Text style={{ color: colors.ambre[500], fontWeight: '700', fontSize: 16 }}>→</Text>
        </Pressable>
      )}

      {(user?.role === 'TEACHER' || user?.role === 'SCHOOL_ADMIN') && (
        <Pressable
          onPress={() => router.push('/(app)/pedagogy/homework')}
          accessibilityRole="button"
          accessibilityLabel="Gérer les devoirs"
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
          <Text style={{ color: colors.white, fontWeight: '700', fontSize: 14 }}>
            Devoirs (TAF)
          </Text>
          <Text style={{ color: colors.ambre[500], fontWeight: '700', fontSize: 16 }}>→</Text>
        </Pressable>
      )}

      {user?.role === 'TEACHER' && <TaughtClasses title={isKG ? 'Mes groupes' : 'Mes classes'} />}
      {user?.role === 'PARENT' && <ChildrenMarks />}
      {user?.role === 'SCHOOL_ADMIN' && <SchoolClasses />}
      {!user?.role && <ChildrenMarks />}
    </ScrollView>
  );
}
