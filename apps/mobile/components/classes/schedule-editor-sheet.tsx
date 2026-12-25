import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { whose } from '@ecole-saas/shared';
import { FormSheet, colors } from '@klasso/ui-mobile';
import { SheetButtons } from '@/components/ui/sheet-buttons';
import type { ClassSummary } from '@/lib/api/classes';
import { LessonFields } from './lesson-fields';
import { LessonList } from './lesson-list';
import { useNewLesson } from './use-new-lesson';

interface ScheduleEditorSheetProps {
  schoolClass: ClassSummary;
  onClose: () => void;
}

/** Éditeur d'emploi du temps d'une classe (créneaux : ajout / suppression). */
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
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: colors.line,
          paddingTop: 12,
          marginTop: 4,
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink[900], marginBottom: 8 }}>
          {t('schedule.newLesson')}
        </Text>
        <LessonFields lesson={lesson} />
      </View>
    </FormSheet>
  );
}
