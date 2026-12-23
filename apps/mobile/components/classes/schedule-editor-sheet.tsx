import { Text, View } from 'react-native';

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
  const lesson = useNewLesson(schoolClass.id);
  return (
    <FormSheet
      visible
      title={`Emploi du temps — ${schoolClass.name}`}
      onClose={onClose}
      footer={
        <SheetButtons
          label="Ajouter le créneau"
          onSubmit={() => lesson.submit()}
          isSubmitting={lesson.isSending}
          closeLabel="Fermer"
          onClose={onClose}
        />
      }
    >
      <LessonList classId={schoolClass.id} />
      <View
        style={{
          borderTopWidth: 1,
          borderTopColor: colors.paper[100],
          paddingTop: 12,
          marginTop: 4,
        }}
      >
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.ink[900], marginBottom: 8 }}>
          Nouveau créneau
        </Text>
        <LessonFields lesson={lesson} />
      </View>
    </FormSheet>
  );
}
