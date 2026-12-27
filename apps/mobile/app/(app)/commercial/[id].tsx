import { useLocalSearchParams } from 'expo-router';
import { ScrollView } from 'react-native';

import { semantic } from '@klasso/ui-mobile';
import {
  OrganizationDetails,
  OrganizationSkeleton,
} from '@/components/commercial/organization-details';
import { OrganizationError } from '@/components/commercial/organization-error';
import { useOrganization } from '@/lib/api/commercial';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** One of the schools that a sales agent has registered. */
export default function OrganizationDetailScreen() {
  const { id = '' } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useOrganization(id);
  const refreshControl = useRefreshControl(refetch);

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, paddingBottom: 32 }}
      refreshControl={refreshControl}
    >
      {data ? (
        <OrganizationDetails organization={data} />
      ) : isLoading ? (
        <OrganizationSkeleton />
      ) : (
        <OrganizationError error={error} onRetry={() => void refetch()} />
      )}
    </ScrollView>
  );
}
