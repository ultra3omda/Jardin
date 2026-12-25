'use client';

import { useMutation } from '@tanstack/react-query';
import { Tags } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { BackLink } from '@/components/ui/back-link';
import { EmptyState } from '@/components/ui/empty-state';
import { ErrorRetry } from '@/components/ui/error-retry';
import { TableSkeleton } from '@/components/ui/table-skeleton';
import { useClasses, type SchoolClass } from '@/lib/api/classes';
import {
  previewFeeAssignment,
  useFeeTypes,
  type FeeAssignmentPreview,
  type FeeToAssign,
  type FeeType,
} from '@/lib/api/fees';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useUnsavedChanges } from '@/lib/ui/use-unsaved-changes';
import {
  assignFeeSchema,
  NOTHING_CHOSEN,
  type AssignFeeValues,
  type TypedAssignFee,
} from '@/lib/validation/fees.schemas';
import { useReadingResolver } from '@/lib/validation/use-reading-resolver';

import { FeePage } from '../_components/fee-page';
import { AssignForm } from './new/assign-form';
import { AssignReview } from './new/assign-review';

/** G2 — Gives a fee to a class or to a level: what is chosen, then who would owe what. */
export function AssignFeeClient() {
  const t = useSchoolTexts('fees');
  return (
    <div className="space-y-4">
      <BackLink href="/frais/affectation" label={t('owed.title')} />
      <FeePage title={t('give.action')} intro={t('give.intro')}>
        <Assignment />
      </FeePage>
    </div>
  );
}

function Assignment() {
  const t = useSchoolTexts('fees');
  const fees = useFeeTypes();
  const classes = useClasses();
  if (fees.isLoading || classes.isLoading) return <TableSkeleton rows={4} cols={2} />;
  if (!fees.data || !classes.data) {
    const readAgain = () => [fees, classes].forEach(({ refetch }) => refetch());
    return <ErrorRetry message={t('notLoaded')} onRetry={readAgain} />;
  }
  const offered = fees.data.filter(({ active }) => active);
  if (offered.length === 0) {
    return (
      <EmptyState
        icon={<Tags className="h-8 w-8" />}
        title={t('give.noFee')}
        description={t('give.noFeeText')}
        action={{ label: t('give.openCatalogue'), href: '/frais/types' }}
      />
    );
  }
  return <Steps fees={offered} classes={classes.data} />;
}

/** What is asked, for a fee as it was when it was chosen. */
interface Asked {
  fee: FeeType;
  asked: FeeToAssign;
}
type Checked = Asked & { preview: FeeAssignmentPreview };

/** The pupils a fee is not for, kept while the other choices about it are corrected. */
interface LeftOut {
  feeTypeId: string;
  pupils: ReadonlySet<string>;
}
const NOBODY: LeftOut = { feeTypeId: '', pupils: new Set() };

function Steps({ fees, classes }: { fees: FeeType[]; classes: SchoolClass[] }) {
  const form = useForm<TypedAssignFee, unknown, AssignFeeValues>({
    resolver: useReadingResolver(assignFeeSchema),
    defaultValues: NOTHING_CHOSEN,
  });
  const [checked, setChecked] = useState<Checked | null>(null);
  const [leftOut, setLeftOut] = useState(NOBODY);
  const [isBack, setIsBack] = useState(false);
  const { mutate: check, isPending, variables, error } = useCheck(setChecked);
  useUnsavedChanges(form.formState.isDirty && !checked);

  if (checked) {
    const feeTypeId = checked.fee.id;
    return (
      <AssignReview
        {...checked}
        leftOut={leftOut.feeTypeId === feeTypeId ? leftOut.pupils : NOBODY.pupils}
        onLeaveOut={(pupils) => setLeftOut({ feeTypeId, pupils })}
        checking={isPending ? variables.asked : undefined}
        checkError={error}
        onCheckAgain={(asked) => check({ fee: checked.fee, asked })}
        onBack={() => {
          setIsBack(true);
          setChecked(null);
        }}
      />
    );
  }
  return (
    <AssignForm
      form={form}
      fees={fees}
      classes={classes}
      takesFocus={isBack}
      isPending={isPending}
      error={error}
      onSubmit={form.handleSubmit((values) => {
        const fee = fees.find(({ id }) => id === values.feeTypeId);
        if (fee) check({ fee, asked: toRequest(values) });
      })}
    />
  );
}

function useCheck(onChecked: (checked: Checked) => void) {
  const token = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: async ({ fee, asked }: Asked) => ({
      fee,
      asked,
      preview: await previewFeeAssignment(requireToken(token), asked),
    }),
    onSuccess: onChecked,
  });
}

const toRequest = ({ target, chosen, ...fee }: AssignFeeValues): FeeToAssign => ({
  ...fee,
  ...(target === 'class' ? { classId: chosen } : { level: chosen }),
});
