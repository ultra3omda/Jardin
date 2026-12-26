import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, View } from 'react-native';

import { EmptyState, ErrorState, Fab, Skeleton, colors, radius } from '@klasso/ui-mobile';
import { AssignStudentsSheet } from '@/components/transport/assign-students-sheet';
import { LineCard } from '@/components/transport/line-card';
import { LineSheet } from '@/components/transport/line-sheet';
import { DeleteDialog } from '@/components/ui/delete-dialog';
import {
  BUS_ROUTES_KEY,
  TRANSPORT_ASSIGNMENTS_KEY,
  deleteBusRoute,
  useBusRoutes,
  type BusRoute,
} from '@/lib/api/transport';
import { SPOTS } from '@/lib/illustrations';

/** Keeps the last line above the floating button. */
const ROOM_FOR_BUTTON = 96;

/** Transport scolaire : les lignes de bus et leurs élèves (admin / personnel). */
export default function ManageTransportScreen() {
  const { t } = useTranslation();
  const [isAdding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<BusRoute | null>(null);
  const [filling, setFilling] = useState<BusRoute | null>(null);

  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: ROOM_FOR_BUTTON }}>
        <Lines onAssign={setFilling} onRemove={setRemoving} />
      </ScrollView>
      <Fab label={t('transport.new')} extended onPress={() => setAdding(true)} />
      {isAdding ? <LineSheet onClose={() => setAdding(false)} /> : null}
      {removing ? (
        <DeleteDialog
          title={t('transport.removeQuestion', { name: removing.name })}
          consequence={
            removing.assignmentCount > 0
              ? t('transport.seatsLost', { count: removing.assignmentCount })
              : t('transport.emptyLine')
          }
          remove={() => deleteBusRoute(removing.id)}
          refresh={[BUS_ROUTES_KEY, TRANSPORT_ASSIGNMENTS_KEY]}
          onClose={() => setRemoving(null)}
        />
      ) : null}
      {filling ? <AssignStudentsSheet route={filling} onClose={() => setFilling(null)} /> : null}
    </View>
  );
}

interface LinesProps {
  onAssign: (line: BusRoute) => void;
  onRemove: (line: BusRoute) => void;
}

function Lines({ onAssign, onRemove }: LinesProps) {
  const { t } = useTranslation();
  const { data, isPending, refetch } = useBusRoutes();
  if (isPending) {
    return (
      <View style={{ gap: 10 }} accessibilityRole="progressbar">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} height={72} radius={radius.lg} />
        ))}
      </View>
    );
  }
  if (!data)
    return <ErrorState message={t('transport.notLoaded')} onRetry={() => void refetch()} />;
  if (data.items.length === 0) {
    return (
      <EmptyState
        picture={SPOTS['transport-arret']}
        title={t('transport.none')}
        description={t('transport.addFirst')}
      />
    );
  }
  return (
    <>
      {data.items.map((line) => (
        <LineCard
          key={line.id}
          line={line}
          onAssign={() => onAssign(line)}
          onRemove={() => onRemove(line)}
        />
      ))}
    </>
  );
}
