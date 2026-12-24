import { ScrollView, Text, View } from 'react-native';

import { ErrorState, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { SchoolLookForm } from '@/components/settings/school-look-form';
import { useBranding } from '@/lib/api/branding';
import { useAuthStore } from '@/lib/auth/store';

/** Room for the form that is on its way. */
const LOADING_HEIGHT = 320;

/** The school as everybody sees it: its name, its logo and its colours. */
export default function ManageSettingsScreen() {
  const tenant = useAuthStore((state) => state.tenant);
  const { data: look, isError, refetch } = useBranding();
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.paper[50] }}
      contentContainerStyle={{ padding: 16, gap: 16 }}
      keyboardShouldPersistTaps="handled"
    >
      {tenant ? (
        <View style={{ gap: 2 }}>
          <Text style={{ fontSize: 18, fontWeight: '700', color: colors.ink[900] }}>
            {tenant.name}
          </Text>
          <Text style={{ fontSize: 13, color: colors.ink[500] }}>
            {`Code de l'école : ${tenant.slug}`}
          </Text>
        </View>
      ) : null}
      {look ? (
        <SchoolLookForm stored={look} />
      ) : isError ? (
        // Without the look in place, saving would replace it blindly.
        <ErrorState
          message="Impossible de charger l'apparence de votre école."
          onRetry={() => void refetch()}
        />
      ) : (
        <View
          accessibilityRole="progressbar"
          accessibilityLabel="Chargement de l'apparence de votre école"
        >
          <Skeleton height={LOADING_HEIGHT} radius={radius.lg} />
        </View>
      )}
    </ScrollView>
  );
}
