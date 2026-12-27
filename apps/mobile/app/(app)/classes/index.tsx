import { RADIUS_PX, whose } from '@ecole-saas/shared';
import { router, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  Tap,
  Text,
  semantic,
  useDelayedFlag,
  type IconName,
} from '@klasso/ui-mobile';
import { YearPicker } from '@/components/classes/year-picker';
import { Tag } from '@/components/lists/tag';
import { SectionHeading } from '@/components/ui/section-heading';
import { useMyClasses, type ClassSummary } from '@/lib/api/classes';
import { useAuthStore } from '@/lib/auth/store';
import { SPOTS } from '@/lib/illustrations';
import { useClassesOfYear } from '@/lib/school/class-years';
import { useTakesRollCall } from '@/lib/school/roll-call';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** The classes: a teacher has their own, the rest of the team all those of the school. */
export default function ClassesScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const role = useAuthStore((s) => s.user?.role);
  const isNursery = useAuthStore((s) => s.tenant?.type === 'KINDERGARTEN');
  const isTeacher = role === 'TEACHER';
  const givesMarks = !isNursery && (isTeacher || role === 'SCHOOL_ADMIN');
  const classes = useMyClasses(isTeacher);
  const refreshControl = useRefreshControl(classes.refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      <SectionHeading
        section="classes"
        title={isTeacher ? t('classes.title') : t('shell.tabs.classes')}
        subtitle={isTeacher ? t('classes.mine') : t('classes.all')}
      />

      {givesMarks || isTeacher ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 24 }}>
          {givesMarks ? (
            <>
              <Shortcut icon="book" label={t('homework.title')} to="/(app)/pedagogy/homework" />
              <Shortcut
                icon="document"
                label={t('evaluations.title')}
                to="/(app)/pedagogy/evaluations"
              />
            </>
          ) : null}
          {isTeacher ? (
            <Shortcut icon="calendar" label={t('schedule.mine')} to="/(app)/classes/schedule" />
          ) : null}
        </View>
      ) : null}

      <SchoolClasses classes={classes} isMine={isTeacher} />
    </ScrollView>
  );
}

interface ShortcutProps {
  /** Decorative: the label says it all. */
  icon: IconName;
  label: string;
  to: Href;
}

const SHORTCUT: ViewStyle = {
  flexGrow: 1,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  paddingVertical: 11,
  paddingHorizontal: 16,
  borderRadius: RADIUS_PX.control,
  borderWidth: 1,
  borderColor: semantic.control,
  backgroundColor: semantic.card,
};

/** A way to what a class is given, beside the roll call: outlined, the cards below are the action. */
function Shortcut({ icon, label, to }: ShortcutProps) {
  return (
    <Tap
      onPress={() => router.push(to)}
      accessibilityRole="link"
      accessibilityLabel={label}
      tint="sunken"
      style={SHORTCUT}
    >
      <Icon name={icon} />
      <Text variant="button">{label}</Text>
    </Tap>
  );
}

interface SchoolClassesProps {
  classes: ReturnType<typeof useMyClasses>;
  isMine: boolean;
}

function SchoolClasses({ classes: { data, refetch, isLoading }, isMine }: SchoolClassesProps) {
  const { t } = useTranslation();
  const { classes, year, years, showYear } = useClassesOfYear(data ?? []);

  if (isLoading) return <CardPlaceholders />;
  if (!data) {
    return <ErrorState message={t('fields.classesNotLoaded')} onRetry={() => void refetch()} />;
  }
  if (data.length === 0) {
    const message = isMine ? t('classes.noneMine') : t('classes.noneInSchool');
    return <EmptyState picture={SPOTS['aucun-groupe']} title={message} />;
  }
  return (
    <View>
      <YearPicker years={years} value={year} onChange={showYear} />
      <View style={{ gap: 16 }}>
        {classes.map((schoolClass) => (
          <ClassCard key={schoolClass.id} schoolClass={schoolClass} />
        ))}
      </View>
    </View>
  );
}

const CARD_HEIGHT = 96;

/** Nothing for a short wait, then the shape of the cards (MASTER.md § 8). */
function CardPlaceholders() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      style={{ gap: 16 }}
      accessibilityRole="progressbar"
      accessibilityLabel={t('evaluations.loadingClasses')}
    >
      {[0, 1, 2].map((placeholder) => (
        <Skeleton key={placeholder} height={CARD_HEIGHT} shape="block" />
      ))}
    </View>
  );
}

/** A class is a card that opens its roll call: the whole of it answers to the finger. */
function ClassCard({ schoolClass }: { schoolClass: ClassSummary }) {
  const { t } = useTranslation();
  const { id, name, level, subject, studentCount = 0 } = schoolClass;
  const takesRollCall = useTakesRollCall();
  return (
    <Card
      onPress={() => router.push({ pathname: '/(app)/classes/attendance/[id]', params: { id } })}
      accessibilityLabel={t(takesRollCall ? 'rollCall.of' : 'rollCall.read.of', whose(name))}
    >
      <Text variant="cardTitle">{name}</Text>
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: 8,
          marginTop: 4,
        }}
      >
        <Tag label={level} />
        <Text variant="hint" tone="muted">
          {t('students.count', { count: studentCount })}
        </Text>
      </View>
      {subject ? (
        <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
          {subject}
        </Text>
      ) : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 12 }}>
        <Text variant="hintStrong" tone="action">
          {t(takesRollCall ? 'rollCall.title' : 'rollCall.read.see')}
        </Text>
        <Icon name="forward" tone="action" />
      </View>
    </Card>
  );
}
