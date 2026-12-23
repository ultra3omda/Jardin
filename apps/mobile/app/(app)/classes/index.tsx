import React from 'react';
import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from '@klasso/ui-mobile';
import { YearPicker } from '@/components/classes/year-picker';
import { useAuthStore } from '@/lib/auth/store';
import { useMyClasses as useMyClassesAPI, type ClassSummary } from '@/lib/api/classes';
import { useMyGrades, type ChildGrades } from '@/lib/api/evaluations';
import { averageText } from '@/lib/grades/marks';
import { useClassesOfYear } from '@/lib/school/class-years';

// ─── Level → left-border color map ───────────────────────────────────────────

const LEVEL_COLORS: Record<string, string> = {
  CP: '#3b82f6',
  CE1: '#22c55e',
  CE2: '#10b981',
  CM1: '#f59e0b',
  CM2: '#f97316',
  PS: '#a78bfa',
  MS: '#8b5cf6',
  GS: '#6d28d9',
  TPS: '#c084fc',
};

function levelColor(level: string): string {
  const upper = level.toUpperCase();
  for (const [key, val] of Object.entries(LEVEL_COLORS)) {
    if (upper.includes(key)) return val;
  }
  return colors.navy[700] ?? '#1e3a5f';
}

// ─── Shared helpers ──────────────────────────────────────────────────────────

function SectionTitle({ children }: { children: React.ReactNode }) {
  return (
    <Text
      style={{
        fontSize: 11,
        fontWeight: '700',
        textTransform: 'uppercase',
        letterSpacing: 1,
        color: colors.ink[300],
        marginBottom: 10,
        marginTop: 4,
      }}
    >
      {children}
    </Text>
  );
}

function SkeletonCard() {
  return (
    <View
      style={{
        height: 90,
        backgroundColor: colors.paper[100],
        borderRadius: radius.lg,
        marginBottom: 10,
      }}
    />
  );
}

function SkeletonList() {
  return (
    <View>
      <SkeletonCard />
      <SkeletonCard />
      <SkeletonCard />
    </View>
  );
}

function ErrorState({ onRetry }: { onRetry: () => void }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 32, gap: 12 }}>
      <Text style={{ fontSize: 14, color: colors.ink[500], textAlign: 'center' }}>
        Impossible de charger les classes.
      </Text>
      <Pressable
        onPress={onRetry}
        style={{
          paddingHorizontal: 20,
          paddingVertical: 10,
          backgroundColor: colors.ink[900],
          borderRadius: radius.md,
        }}
        accessibilityRole="button"
        accessibilityLabel="Réessayer le chargement"
      >
        <Text style={{ color: colors.white, fontWeight: '600', fontSize: 13 }}>Réessayer</Text>
      </Pressable>
    </View>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <View style={{ alignItems: 'center', paddingVertical: 40 }}>
      <Text style={{ fontSize: 14, color: colors.ink[300] }}>{message}</Text>
    </View>
  );
}

// ─── Teacher / Admin class card ──────────────────────────────────────────────

function ClassCard({ cls, canRecord }: { cls: ClassSummary; canRecord: boolean }) {
  const borderColor = levelColor(cls.level);

  function handleRollCall() {
    router.push({ pathname: '/(app)/classes/attendance/[id]', params: { id: cls.id } });
  }

  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        borderLeftWidth: 4,
        borderLeftColor: borderColor,
        padding: 14,
        marginBottom: 10,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}>
            {cls.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <View
              style={{
                paddingHorizontal: 8,
                paddingVertical: 2,
                borderRadius: 6,
                backgroundColor: borderColor + '18',
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '600', color: borderColor }}>
                {cls.level}
              </Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.ink[500] }}>
              {cls.studentCount ?? 0} {(cls.studentCount ?? 0) === 1 ? 'élève' : 'élèves'}
            </Text>
          </View>
          {cls.subject ? (
            <Text style={{ fontSize: 12, color: colors.ink[300], marginTop: 3 }}>{cls.subject}</Text>
          ) : null}
        </View>
      </View>

      {canRecord ? (
        <Pressable
          onPress={handleRollCall}
          accessibilityRole="button"
          accessibilityLabel={`Faire l'appel de ${cls.name}`}
          style={{
            marginTop: 12,
            paddingVertical: 10,
            borderRadius: radius.md,
            backgroundColor: colors.ambre[50],
            borderWidth: 1,
            borderColor: colors.ambre[100],
            alignItems: 'center',
          }}
        >
          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ambre[700] }}>
            Faire l&apos;appel
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// ─── Teacher / Admin view ────────────────────────────────────────────────────

function TeacherAdminView({ all, isAdmin }: { all: ClassSummary[]; isAdmin: boolean }) {
  const { classes, year, years, showYear } = useClassesOfYear(all);
  if (all.length === 0) {
    return (
      <EmptyState
        message={isAdmin ? 'Aucune classe dans cet établissement.' : 'Aucune classe assignée.'}
      />
    );
  }
  return (
    <View>
      <YearPicker years={years} value={year} onChange={showYear} />
      <SectionTitle>{isAdmin ? 'Toutes les classes' : 'Vos classes assignées'}</SectionTitle>
      {classes.map((cls) => (
        <ClassCard key={cls.id} cls={cls} canRecord />
      ))}
    </View>
  );
}

function TeacherAdminContainer({ isAdmin }: { isAdmin: boolean }) {
  // Admin sees all classes; teacher sees only their assigned ones (mine=true).
  const { data, isLoading, isError, refetch } = useMyClassesAPI(!isAdmin);
  if (isLoading) return <SkeletonList />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  return <TeacherAdminView all={data ?? []} isAdmin={isAdmin} />;
}

// ─── Parent view ─────────────────────────────────────────────────────────────

function ParentChildCard({ child }: { child: ChildGrades }) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>
        {child.childName}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{child.className}</Text>
      {child.average !== null ? (
        <Text
          style={{ fontSize: 12, color: colors.ambre[700], marginTop: 4, fontWeight: '600' }}
        >
          {`Moyenne${child.period ? ` ${child.period.name}` : ''} : ${averageText(child.average)}/20`}
        </Text>
      ) : null}
    </View>
  );
}

function ParentContainer() {
  const { data, isLoading, isError, refetch } = useMyGrades();
  if (isLoading) return <SkeletonList />;
  if (isError) return <ErrorState onRetry={() => void refetch()} />;
  const children = data ?? [];
  if (children.length === 0) return <EmptyState message="Aucun enfant inscrit." />;
  return (
    <View>
      <SectionTitle>Classes de vos enfants</SectionTitle>
      {children.map((child) => (
        <ParentChildCard key={child.studentId} child={child} />
      ))}
    </View>
  );
}

// ─── Main screen ─────────────────────────────────────────────────────────────

export default function ClassesScreen() {
  const insets = useSafeAreaInsets();
  const user = useAuthStore((s) => s.user);
  const role = user?.role;

  const isAdmin = role === 'SCHOOL_ADMIN';
  const isTeacher = role === 'TEACHER';
  const isParent = role === 'PARENT';

  const subtitle =
    isTeacher
      ? 'Vos classes assignées'
      : isAdmin
        ? 'Toutes les classes'
        : 'Classes de vos enfants';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: 32 }}
    >
      <Text
        style={{ fontSize: 22, fontWeight: '700', color: colors.ink[900], marginBottom: 4 }}
        accessibilityRole="header"
      >
        Mes classes
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 20 }}>{subtitle}</Text>

      {(isTeacher || isAdmin) && (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
          <Pressable
            onPress={() => router.push('/(app)/pedagogy/homework')}
            accessibilityRole="button"
            accessibilityLabel="Gérer les devoirs"
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 12,
              borderRadius: radius.lg,
              backgroundColor: colors.ink[900],
            }}
          >
            <Text style={{ color: colors.white, fontWeight: '700', fontSize: 13 }}>📋 Devoirs</Text>
          </Pressable>
          <Pressable
            onPress={() => router.push('/(app)/pedagogy/evaluations')}
            accessibilityRole="button"
            accessibilityLabel="Gérer les évaluations"
            style={{
              flex: 1,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: 12,
              borderRadius: radius.lg,
              backgroundColor: colors.ink[900],
            }}
          >
            <Text style={{ color: colors.white, fontWeight: '700', fontSize: 13 }}>📝 Évaluations</Text>
          </Pressable>
        </View>
      )}

      {isTeacher && (
        <Pressable
          onPress={() => router.push('/(app)/classes/schedule')}
          accessibilityRole="button"
          accessibilityLabel="Voir mon emploi du temps"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: 12,
            marginBottom: 20,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.paper[100],
            backgroundColor: colors.white,
          }}
        >
          <Text style={{ color: colors.ink[900], fontWeight: '700', fontSize: 13 }}>
            🗓️ Mon emploi du temps
          </Text>
        </Pressable>
      )}

      {(isTeacher || isAdmin) && <TeacherAdminContainer isAdmin={isAdmin} />}
      {isParent && <ParentContainer />}
      {!role && <ParentContainer />}
    </ScrollView>
  );
}
