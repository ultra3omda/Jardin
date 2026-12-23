import { router } from 'expo-router';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Fab, colors, radius } from '@klasso/ui-mobile';
import { PagedCards } from '@/components/school-life/paged-cards';
import { StatusChip } from '@/components/school-life/status-chip';
import { useHomeworkList, type Homework } from '@/lib/api/homework';
import { formatDay } from '@/lib/api/school-day';

export default function HomeworkListScreen() {
  const list = useHomeworkList();
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 96 }}>
        <PagedCards
          list={list}
          keyOf={({ id }) => id}
          failure="Impossible de charger les devoirs."
          empty={{
            icon: 'reader-outline',
            title: 'Aucun devoir',
            description: 'Donnez le premier avec « Nouveau devoir ».',
          }}
          nextLabel="Voir les devoirs précédents"
        >
          {(homework) => <HomeworkCard homework={homework} />}
        </PagedCards>
      </ScrollView>
      <Fab
        label="Nouveau devoir"
        extended
        onPress={() => router.push('/(app)/pedagogy/homework/new')}
      />
    </View>
  );
}

function HomeworkCard({ homework }: { homework: Homework }) {
  const { id, title, className, subjectName, dueDate, submissionCount, submittedCount } = homework;
  const isDone = submissionCount > 0 && submittedCount === submissionCount;
  const due = formatDay(dueDate, { day: '2-digit', month: 'short', year: 'numeric' });
  return (
    <Pressable
      onPress={() => router.push({ pathname: '/(app)/pedagogy/homework/[id]', params: { id } })}
      accessibilityRole="button"
      accessibilityLabel={`Suivi de ${title}, ${className}`}
      style={{
        backgroundColor: colors.white,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.paper[100],
        padding: 14,
        marginBottom: 10,
      }}
    >
      <Text style={{ fontSize: 15, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
      <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 3, marginBottom: 8 }}>
        {[className, subjectName, `échéance ${due}`].filter(Boolean).join(' · ')}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <StatusChip
          label={`${submittedCount} rendu${submittedCount > 1 ? 's' : ''}`}
          color={isDone ? colors.status.success500 : colors.ambre[600]}
        />
        {homework.attachmentUrl ? (
          <Text style={{ fontSize: 12, color: colors.ink[500] }}>📎 pièce jointe</Text>
        ) : null}
      </View>
    </Pressable>
  );
}
