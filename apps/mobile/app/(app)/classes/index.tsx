import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { whose } from '@ecole-saas/shared';
import { EmptyState, ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { YearPicker } from '@/components/classes/year-picker';
import { StatusChip } from '@/components/school-life/status-chip';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import { useMyGrades, type ChildGrades } from '@/lib/api/evaluations';
import { useAuthStore } from '@/lib/auth/store';
import { averageText } from '@/lib/grades/marks';
import { useClassesOfYear } from '@/lib/school/class-years';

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
  const known = Object.entries(LEVEL_COLORS).find(([name]) => upper.includes(name));
  return known?.[1] ?? colors.navy[700];
}

/** The classes: those of the school or of the teacher, or those of the children of a parent. */
export default function ClassesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useAuthStore((s) => s.user?.role);
  const isNursery = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');
  const isDirection = role === 'SCHOOL_ADMIN';
  const isTeacher = role === 'TEACHER';
  const whose = isTeacher ? 'mine' : isDirection ? 'all' : 'ofChildren';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingTop: insets.top + 20, paddingBottom: 32 }}
    >
      <Text
        style={{ fontSize: 22, fontWeight: '700', color: colors.ink[900], marginBottom: 4 }}
        accessibilityRole="header"
      >
        {t('classes.title')}
      </Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginBottom: 20 }}>
        {t(`classes.${whose}`)}
      </Text>

      {(isTeacher || isDirection) && !isNursery ? (
        <View style={{ flexDirection: 'row', gap: 10, marginBottom: 20 }}>
          <Shortcut icon="📋" label={t('homework.title')} to="/(app)/pedagogy/homework" isMain />
          <Shortcut
            icon="📝"
            label={t('evaluations.title')}
            to="/(app)/pedagogy/evaluations"
            isMain
          />
        </View>
      ) : null}
      {isTeacher ? (
        <View style={{ flexDirection: 'row', marginBottom: 20 }}>
          <Shortcut icon="🗓️" label={t('schedule.mine')} to="/(app)/classes/schedule" />
        </View>
      ) : null}

      {isTeacher || isDirection ? <SchoolClasses isDirection={isDirection} /> : null}
      {!role || role === 'PARENT' ? <ChildrenClasses /> : null}
    </ScrollView>
  );
}

interface ShortcutProps {
  /** Decorative: the label says it all. */
  icon: string;
  label: string;
  to: Href;
  isMain?: boolean;
}

function Shortcut({ icon, label, to, isMain }: ShortcutProps) {
  return (
    <Pressable
      onPress={() => router.push(to)}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={{
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: isMain ? colors.ink[900] : colors.line,
        backgroundColor: isMain ? colors.ink[900] : colors.white,
      }}
    >
      <Text
        style={{ color: isMain ? colors.white : colors.ink[900], fontWeight: '700', fontSize: 13 }}
      >
        {icon} {label}
      </Text>
    </Pressable>
  );
}

function SchoolClasses({ isDirection }: { isDirection: boolean }) {
  const { t } = useTranslation();
  const { data, refetch, isLoading } = useMyClasses(!isDirection);
  const { classes, year, years, showYear } = useClassesOfYear(data ?? []);

  if (isLoading) return <CardPlaceholders />;
  if (!data) return <NotLoaded onRetry={refetch} />;
  if (data.length === 0) {
    const message = isDirection ? t('classes.noneInSchool') : t('classes.noneMine');
    return <EmptyState icon="school-outline" title={message} />;
  }
  return (
    <View>
      <YearPicker years={years} value={year} onChange={showYear} />
      {classes.map((schoolClass) => (
        <ClassCard key={schoolClass.id} schoolClass={schoolClass} />
      ))}
    </View>
  );
}

function ChildrenClasses() {
  const { t } = useTranslation();
  const { data, refetch, isLoading } = useMyGrades();

  if (isLoading) return <CardPlaceholders />;
  if (!data) return <NotLoaded onRetry={refetch} />;
  if (data.length === 0) {
    return (
      <EmptyState
        icon="people-outline"
        title={t('children.none')}
        description={t('children.noneText')}
      />
    );
  }
  return (
    <View>
      {data.map((child) => (
        <ChildCard key={child.studentId} child={child} />
      ))}
    </View>
  );
}

function CardPlaceholders() {
  const { t } = useTranslation();
  return (
    <View
      style={{ gap: 10 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('evaluations.loadingClasses')}
    >
      {[0, 1, 2].map((placeholder) => (
        <Skeleton key={placeholder} height={90} radius={radius.lg} />
      ))}
    </View>
  );
}

function NotLoaded({ onRetry }: { onRetry: () => unknown }) {
  const { t } = useTranslation();
  return <ErrorState message={t('fields.classesNotLoaded')} onRetry={() => void onRetry()} />;
}

function Card({ children, stripe }: { children: ReactNode; stripe?: string }) {
  return (
    <View
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.line,
        ...(stripe && { borderStartWidth: 4, borderStartColor: stripe }),
        padding: 14,
        marginBottom: 10,
      }}
    >
      {children}
    </View>
  );
}

function ClassCard({ schoolClass }: { schoolClass: ClassSummary }) {
  const { t } = useTranslation();
  const { id, name, level, subject, studentCount = 0 } = schoolClass;
  return (
    <Card stripe={levelColor(level)}>
      <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}>{name}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <StatusChip label={level} color={levelColor(level)} />
        <Text style={{ fontSize: 12, color: colors.ink[500] }}>
          {t('students.count', { count: studentCount })}
        </Text>
      </View>
      {subject ? (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 3 }}>{subject}</Text>
      ) : null}
      <Pressable
        onPress={() => router.push({ pathname: '/(app)/classes/attendance/[id]', params: { id } })}
        accessibilityRole="button"
        accessibilityLabel={t('rollCall.of', whose(name))}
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
          {t('rollCall.title')}
        </Text>
      </Pressable>
    </Card>
  );
}

function ChildCard({ child }: { child: ChildGrades }) {
  const { t } = useTranslation();
  const { childName, className, period, average } = child;
  return (
    <Card>
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{childName}</Text>
      <Text style={{ fontSize: 13, color: colors.ink[500], marginTop: 2 }}>{className}</Text>
      {average === null ? null : (
        <Text style={{ fontSize: 12, color: colors.ambre[700], marginTop: 4, fontWeight: '600' }}>
          {period
            ? t('classes.averageIn', { term: period.name, value: averageText(average) })
            : t('classes.average', { value: averageText(average) })}
        </Text>
      )}
    </Card>
  );
}
