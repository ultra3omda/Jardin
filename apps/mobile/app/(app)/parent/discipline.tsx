import { ScrollView } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { IncidentList } from '@/components/school-life/incident-list';

/** What was reported about the children of the parent, who only reads it. */
export default function ParentDisciplineScreen() {
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <IncidentList canChange={false} />
    </ScrollView>
  );
}
