import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { FormSheet, Text, semantic } from '@klasso/ui-mobile';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import type { ClassSummary } from '@/lib/api/classes';
import { LessonFields } from './lesson-fields';
import { LessonList } from './lesson-list';
import { useNewLesson } from './use-new-lesson';

interface ScheduleEditorSheetProps {
  schoolClass: ClassSummary;
  onClose: () => void;
}

/** The timetable of a class: its lessons, each of which can be removed, and a new one to add. */
export function ScheduleEditorSheet({ schoolClass, onClose }: ScheduleEditorSheetProps) {
  const { t } = useTranslation();
  const lesson = useNewLesson(schoolClass.id);
  return (
    <FormSheet
      visible
      title={t('schedule.of', whose(schoolClass.name))}
      onClose={onClose}
      isBusy={lesson.isSending}
      footer={
        <SheetButtons
          label={t('schedule.addLesson')}
          onSubmit={() => lesson.submit()}
          isSubmitting={lesson.isSending}
          closeLabel={t('common.close')}
          onClose={onClose}
        />
      }
    >
      <LessonList classId={schoolClass.id} />
      <View style={{ borderTopWidth: 1, borderTopColor: semantic.hairline, paddingTop: 16 }}>
        <Text variant="cardTitle" accessibilityRole="header" style={{ marginBottom: 12 }}>
          {t('schedule.newLesson')}
        </Text>
        <LessonFields lesson={lesson} />
      </View>
    </FormSheet>
  );
}
