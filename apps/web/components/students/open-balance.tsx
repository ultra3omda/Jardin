'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { ExplainedChoices } from '@/components/crud/explained-choices';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import {
  archiveStudentOwing,
  refusalDetail,
  useFeeWrite,
  type OpenBalance,
  type OpenBalanceChoice,
} from '@/lib/api/fees';
import { deleteStudent } from '@/lib/api/students';
import { useFormats } from '@/lib/i18n/use-formats';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';

interface Person {
  id: string;
  firstName: string;
  lastName: string;
}

/** A pupil the API kept, until somebody decides. */
interface Owing extends OpenBalance {
  id: string;
  name: string;
  /** `null` to leave the pupil where they are. */
  decide: (choice: OpenBalanceChoice | null) => void;
}

/**
 * Archives pupils, like `deleteStudent`. The API keeps those who still owe something: this asks
 * what becomes of it, once for them all, then archives them. The page shows `question`.
 */
export function useOpenBalance(students: readonly Person[]) {
  const [owing, setOwing] = useState<readonly Owing[]>([]);
  const [underWay, setUnderWay] = useState(0);
  const { mutateAsync: archiveOwing } = useFeeWrite(archiveStudentOwing);

  const archiveStudent = async (token: string, id: string): Promise<void> => {
    setUnderWay((count) => count + 1);
    try {
      await deleteStudent(token, id);
    } catch (refusal) {
      const balance = refusalDetail<OpenBalance>(refusal, 'STUDENT_HAS_OPEN_BALANCE');
      if (!balance) throw refusal;
      const { firstName, lastName } = students.find((each) => each.id === id)!;
      const { due, upcoming } = balance;
      const name = `${firstName} ${lastName}`;
      const openBalance = await new Promise<OpenBalanceChoice | null>((decide) =>
        setOwing((others) => [...others, { id, name, due, upcoming, decide }]),
      );
      if (!openBalance) throw refusal;
      await archiveOwing({ id, openBalance });
    } finally {
      setUnderWay((count) => count - 1);
    }
  };
  const decide = (choice: OpenBalanceChoice | null) => {
    setOwing([]);
    owing.forEach((each) => each.decide(choice));
  };

  // Each pupil is a request of its own: the question waits for the last of their answers.
  const isAsked = owing.length > 0 && owing.length === underWay;
  return {
    archiveStudent,
    isAsked,
    question: isAsked && <OpenBalanceQuestion owing={owing} onDecide={decide} />,
  };
}

interface QuestionProps {
  owing: readonly Owing[];
  onDecide: Owing['decide'];
}

/** What is due stays owed. What is not due yet may go with the pupil. */
function OpenBalanceQuestion({ owing, onDecide }: QuestionProps) {
  const t = useSchoolTexts('fees');
  const tCommon = useTranslations('common');
  const [chosen, setChosen] = useState<OpenBalanceChoice | ''>('');
  const isChoice = owing.some(({ upcoming }) => upcoming > 0);
  const choice = isChoice ? chosen : 'keep';
  return (
    <Modal open title={t('leaving.question')} onClose={() => onDecide(null)}>
      <div className="space-y-4">
        <ul className="space-y-1 text-sm">
          {owing.map((each) => (
            <Owed key={each.id} {...each} />
          ))}
        </ul>
        {isChoice ? (
          <ExplainedChoices
            question={t('leaving.whatOfIt')}
            choices={[
              { value: 'cancel', label: t('leaving.cancel'), explanation: t('leaving.cancelText') },
              { value: 'keep', label: t('leaving.keep'), explanation: t('leaving.keepText') },
            ]}
            value={chosen}
            onChange={setChosen}
          />
        ) : (
          <p className="text-sm">{t('leaving.stays')}</p>
        )}
        <ModalActions>
          <Button type="button" variant="outline" onClick={() => onDecide(null)}>
            {tCommon('cancel')}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!choice}
            onClick={() => choice && onDecide(choice)}
          >
            {t('leaving.archive')}
          </Button>
        </ModalActions>
      </div>
    </Modal>
  );
}

function Owed({ name, due, upcoming }: Owing) {
  const t = useSchoolTexts('fees');
  const { money } = useFormats();
  const amounts = { name, due: money(due), upcoming: money(upcoming) };
  if (upcoming === 0) return <li>{t('leaving.owesDue', amounts)}</li>;
  return <li>{t(due === 0 ? 'leaving.owesUpcoming' : 'leaving.owes', amounts)}</li>;
}
