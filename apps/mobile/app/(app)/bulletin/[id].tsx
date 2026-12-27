import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { Text, semantic } from '@klasso/ui-mobile';
import { BulletinDownloads } from '@/components/bulletins/bulletin-downloads';
import { ChildrenMarks } from '@/components/grades/children-marks';
import { useAuthStore } from '@/lib/auth/store';

/** Relevé de notes d'un enfant (vue parent) : ses moyennes par période et ses bulletins émis. */
export default function BulletinScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const role = useAuthStore((s) => s.user?.role);

  if (role !== 'PARENT') {
    return (
      <View
        style={{
          flex: 1,
          gap: 8,
          backgroundColor: semantic.page,
          padding: 24,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text variant="cardTitle" style={{ textAlign: 'center' }}>
          {t('reportCards.title')}
        </Text>
        <Text tone="muted" style={{ textAlign: 'center' }}>
          {t('reportCards.forStaff')}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      // The page stays open behind the others: it starts afresh for another child.
      key={id}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
    >
      <ChildrenMarks studentId={id} />
      <BulletinDownloads studentId={id} />
    </ScrollView>
  );
}
