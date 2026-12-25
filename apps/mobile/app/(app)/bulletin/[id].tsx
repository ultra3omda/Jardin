import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ScrollView, Text, View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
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
          backgroundColor: colors.paper[50],
          padding: 24,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text
          style={{ fontSize: 15, fontWeight: '600', color: colors.ink[700], textAlign: 'center' }}
        >
          {t('reportCards.title')}
        </Text>
        <Text
          style={{
            fontSize: 13,
            color: colors.ink[500],
            textAlign: 'center',
            marginTop: 6,
            lineHeight: 19,
          }}
        >
          {t('reportCards.forStaff')}
        </Text>
      </View>
    );
  }

  return (
    <ScrollView
      // The page stays open behind the others: it starts afresh for another child.
      key={id}
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 20, paddingBottom: 32 }}
    >
      <ChildrenMarks studentId={id} />
      <BulletinDownloads studentId={id} />
    </ScrollView>
  );
}
