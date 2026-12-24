import { useState } from 'react';
import { Text, View } from 'react-native';

import { Fab, colors } from '@klasso/ui-mobile';
import { ConfirmedAction } from '@/components/school-life/confirmed-action';
import { SearchableList } from '@/components/ui/searchable-list';
import { HR_KEY, cancelLeave, useLeaveBalance, useLeaves, type LeaveRequest } from '@/lib/api/hr';
import { countOf } from '@/lib/dashboard/figures';
import { EntryCard } from './entry-card';
import { LEAVE_STATUSES, LEAVE_TYPE_LABELS } from './labels';
import { LeaveSheet } from './leave-sheet';
import { balanceText, capitalized, daysOff, daysOffCounted } from './texts';

const SENTENCE = { fontSize: 13, lineHeight: 19, color: colors.ink[700] };

/** An employee follows their leave: the API only answers them about themselves. */
export function MyLeaves() {
  const list = useLeaves();
  const { data: balance } = useLeaveBalance();
  const [isRequesting, setRequesting] = useState(false);
  const [takenBack, setTakenBack] = useState<LeaveRequest | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => countOf(count, 'demande', 'demandes')}
        empty={{
          icon: 'sunny-outline',
          title: 'Aucune demande',
          description: "Vous n'avez pas encore demandé de congé.",
        }}
        loadError="Impossible de charger vos congés."
        renderItem={(leave) => <MyLeaveCard leave={leave} onTakeBack={() => setTakenBack(leave)} />}
      >
        {balance ? (
          <Text style={{ ...SENTENCE, fontWeight: '600' }}>{balanceText(balance)}</Text>
        ) : null}
        <Text style={SENTENCE}>
          La direction répond à vos demandes, et vous recevez une notification. Pour annuler un
          congé approuvé, adressez-vous à elle.
        </Text>
      </SearchableList>
      <Fab label="Demander un congé" extended onPress={() => setRequesting(true)} />
      {isRequesting ? <LeaveSheet onClose={() => setRequesting(false)} /> : null}
      {takenBack ? (
        <ConfirmedAction
          title="Annuler cette demande ?"
          message={`Congé demandé ${daysOff(takenBack)}. La direction n'aura plus à y répondre.`}
          confirmLabel="Annuler la demande"
          cancelLabel="Retour"
          destructive
          act={() => cancelLeave(takenBack.id)}
          outdates={HR_KEY}
          notDone="La demande n'est pas annulée."
          onClose={() => setTakenBack(null)}
        />
      ) : null}
    </View>
  );
}

function MyLeaveCard({ leave, onTakeBack }: { leave: LeaveRequest; onTakeBack: () => void }) {
  const { type, status, reason, reviewNote } = leave;
  return (
    <EntryCard
      title={LEAVE_TYPE_LABELS[type]}
      status={LEAVE_STATUSES[status]}
      lines={[
        capitalized(daysOffCounted(leave)),
        reason && `Motif : ${reason}`,
        reviewNote && `Réponse : ${reviewNote}`,
      ]}
      name={daysOff(leave)}
      actions={
        status === 'PENDING'
          ? [{ label: 'Annuler la demande', isDestructive: true, onPress: onTakeBack }]
          : []
      }
    />
  );
}
