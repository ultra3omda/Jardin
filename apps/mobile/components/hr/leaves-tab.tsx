import { useState } from 'react';
import { Text, View } from 'react-native';

import { Fab, Picker, colors } from '@klasso/ui-mobile';
import { SearchableList } from '@/components/ui/searchable-list';
import { useLeaves, type LeaveRequest, type LeaveStatus } from '@/lib/api/hr';
import { useAuthStore } from '@/lib/auth/store';
import { countOf } from '@/lib/dashboard/figures';
import { EntryCard } from './entry-card';
import { LEAVE_STATUSES, LEAVE_TYPE_LABELS } from './labels';
import { LeaveQuestions, type LeaveDecision, type LeaveQuestion } from './leave-questions';
import { LeaveSheetForStaff } from './leave-sheet';
import { daysOff, daysOffCounted, whoseEntry } from './texts';

const ANY_STATUS = '';

const STATUS_OPTIONS = [
  { value: ANY_STATUS, label: 'Tous les statuts' },
  ...Object.entries(LEAVE_STATUSES).map(([value, { label }]) => ({ value, label })),
];

const NOTHING_YET = {
  title: 'Aucune demande',
  description:
    "Les employés font leur demande depuis « Mon dossier ». Vous pouvez aussi l'écrire pour eux.",
};

const noneWith = (status: string) => ({
  title: `Aucune demande avec le statut « ${status} »`,
  description: 'Choisissez un autre statut pour voir les autres demandes.',
});

/** The leave of all the staff, answered by the direction. */
export function LeavesTab() {
  const [status, setStatus] = useState<LeaveStatus | ''>(ANY_STATUS);
  const list = useLeaves(status || undefined);
  const [isRequesting, setRequesting] = useState(false);
  const [question, setQuestion] = useState<LeaveQuestion | null>(null);

  return (
    <View style={{ flex: 1 }}>
      <SearchableList
        list={list}
        counted={(count) => countOf(count, 'demande', 'demandes')}
        searchLabel="Rechercher un employé"
        empty={{
          icon: 'sunny-outline',
          ...(status ? noneWith(LEAVE_STATUSES[status].label) : NOTHING_YET),
        }}
        loadError="Impossible de charger les congés."
        renderItem={(leave) => (
          <LeaveCard leave={leave} onDecide={(decision) => setQuestion({ decision, leave })} />
        )}
      >
        <Picker
          label="Statut"
          value={status}
          onChange={(chosen) => setStatus(chosen as LeaveStatus | '')}
          options={STATUS_OPTIONS}
        />
      </SearchableList>
      <Fab label="Demander un congé" extended onPress={() => setRequesting(true)} />
      {isRequesting ? <LeaveSheetForStaff onClose={() => setRequesting(false)} /> : null}
      {question ? <LeaveQuestions question={question} onClose={() => setQuestion(null)} /> : null}
    </View>
  );
}

const DECISIONS: Record<LeaveDecision, string> = {
  approve: 'Approuver',
  refuse: 'Refuser',
  cancel: 'Annuler',
};

/** Once refused or cancelled, nothing is left to decide. */
const POSSIBLE: Record<LeaveStatus, LeaveDecision[]> = {
  PENDING: ['approve', 'refuse', 'cancel'],
  APPROVED: ['cancel'],
  REJECTED: [],
  CANCELLED: [],
};

interface LeaveCardProps {
  leave: LeaveRequest;
  onDecide: (decision: LeaveDecision) => void;
}

function LeaveCard({ leave, onDecide }: LeaveCardProps) {
  const isMine = useAuthStore((s) => s.user?.id) === leave.userId;
  const { type, status, reason, reviewNote } = leave;
  const possible = POSSIBLE[status].filter((decision) => !isMine || decision === 'cancel');
  return (
    <EntryCard
      title={whoseEntry(leave)}
      status={LEAVE_STATUSES[status]}
      lines={[
        `${LEAVE_TYPE_LABELS[type]}, ${daysOffCounted(leave)}`,
        reason && `Motif : ${reason}`,
        reviewNote && `Réponse : ${reviewNote}`,
      ]}
      name={`${leave.employeeName}, ${daysOff(leave)}`}
      actions={possible.map((decision) => ({
        label: DECISIONS[decision],
        isDestructive: decision !== 'approve',
        onPress: () => onDecide(decision),
      }))}
    >
      {isMine && status === 'PENDING' ? (
        <Text style={{ fontSize: 13, lineHeight: 19, color: colors.ink[500] }}>
          Une autre personne de la direction doit y répondre.
        </Text>
      ) : null}
    </EntryCard>
  );
}
