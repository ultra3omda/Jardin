import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, FormSheet, colors, fonts, radius } from '@klasso/ui-mobile';
import { OpenBalanceQuestion } from '@/components/students/open-balance';
import { Refusal } from '@/components/ui/refusal';
import { SheetFooter } from '@/components/ui/sheet-footer';
import {
  deleteStudent,
  openBalanceIn,
  restoreStudent,
  type OpenBalance,
  type OpenBalanceChoice,
  type OwedAgain,
  type StudentFile,
} from '@/lib/api/students';
import { formatAmount } from '@/lib/school/money';

/**
 * Changes whether a pupil is in the archive. The lists and the counts of the classes follow, and
 * so do the unpaid fees: those to come may go with the pupil, and come back with them.
 */
function useArchiving<Answer>(action: (id: string) => Promise<Answer>, student: StudentFile) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => action(student.id),
    onSuccess: () =>
      Promise.all(
        [['student', student.id], ['students'], ['classes'], ['billing']].map((queryKey) =>
          qc.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export function ArchiveButton({ student }: { student: StudentFile }) {
  const { t } = useTranslation();
  const [isAsking, setIsAsking] = useState(false);

  return (
    <View style={{ flex: 1 }}>
      <Button
        label={t('common.archive')}
        variant="secondary"
        accessibilityLabel={t('students.archive')}
        onPress={() => setIsAsking(true)}
      />
      {isAsking ? <ArchiveSheet student={student} onClose={() => setIsAsking(false)} /> : null}
    </View>
  );
}

/**
 * Asks before the pupil leaves the lists, then what becomes of what they owe, if they do. In one
 * window: an iPhone opens none while another closes.
 */
function ArchiveSheet({ student, onClose }: { student: StudentFile; onClose: () => void }) {
  const { t } = useTranslation();
  const [owed, setOwed] = useState<OpenBalance | null>(null);
  const [chosen, setChosen] = useState<OpenBalanceChoice | null>(null);
  const choice = owed?.upcoming === 0 ? 'keep' : chosen;
  const archive = useArchiving((id) => deleteStudent(id, choice ?? undefined), student);
  const name = `${student.firstName} ${student.lastName}`;
  const submit = () =>
    archive.mutate(undefined, {
      onSuccess: onClose,
      onError: (error) => setOwed((before) => openBalanceIn(error) ?? before),
    });

  return (
    <FormSheet
      visible
      title={owed ? t('students.leaving.question') : t('students.archiveQuestion', { name })}
      onClose={onClose}
      isBusy={archive.isPending}
      hasOwnQuestion
      footer={
        <SheetFooter
          submitLabel={t('common.archive')}
          destructive
          onSubmit={submit}
          onCancel={onClose}
          saving={{
            isPending: archive.isPending,
            error: openBalanceIn(archive.error) ? null : archive.error,
          }}
          disabled={owed !== null && choice === null}
          mustWait
        />
      }
    >
      {owed ? (
        <OpenBalanceQuestion name={name} owed={owed} chosen={chosen} onChoose={setChosen} />
      ) : (
        <Text
          style={{
            paddingBottom: 12,
            fontSize: 15,
            lineHeight: 21,
            fontFamily: fonts.body,
            color: colors.ink[700],
          }}
        >
          {t('students.archiveText', { filter: t('students.archived') })}
        </Text>
      )}
    </FormSheet>
  );
}

interface ArchiveNoticeProps {
  student: StudentFile;
  canRestore: boolean;
}

/** That the pupil is archived; once they are brought back from here, what they owe again. */
export function ArchiveNotice({ student, canRestore }: ArchiveNoticeProps) {
  const { t } = useTranslation();
  const restore = useArchiving(restoreStudent, student);
  if (!student.archivedAt) {
    const owedAgain = restore.data?.owedAgain;
    return owedAgain ? <OwedAgainNotice {...owedAgain} /> : null;
  }
  return (
    <View
      accessibilityRole="alert"
      style={{
        gap: 12,
        marginBottom: 16,
        padding: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.ambre[100],
        backgroundColor: colors.ambre[50],
      }}
    >
      <Text style={{ fontSize: 14, fontFamily: fonts.body, color: colors.ink[900] }}>
        {t('students.archivedNotice')}
      </Text>
      {canRestore ? (
        <Button
          label={t('students.restore')}
          variant="secondary"
          loading={restore.isPending}
          onPress={() => restore.mutate()}
        />
      ) : null}
      <Refusal error={restore.error} />
    </View>
  );
}

function OwedAgainNotice({ count, amount, late }: OwedAgain) {
  const { t } = useTranslation();
  return (
    <View
      accessibilityLiveRegion="polite"
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 16,
        padding: 14,
        borderRadius: radius.lg,
        borderWidth: 1,
        borderColor: colors.teal[100],
        backgroundColor: colors.teal[50],
      }}
    >
      <Ionicons name="checkmark-circle" size={18} color={colors.success} />
      <Text style={{ flex: 1, fontSize: 14, fontFamily: fonts.body, color: colors.ink[900] }}>
        {t(late > 0 ? 'students.leaving.backLate' : 'students.leaving.back', {
          count,
          amount: formatAmount(amount),
          late,
        })}
      </Text>
    </View>
  );
}
