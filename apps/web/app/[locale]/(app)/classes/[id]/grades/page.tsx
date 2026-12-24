import { GradesClient } from './grades-client';

/** `/classes/[id]/grades?period=…&evaluation=…`: the marks of a class. */
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { id: string; locale: string };
  searchParams: { period?: string; evaluation?: string };
}

export default function ClassGradesPage({ params, searchParams }: PageProps): JSX.Element {
  return (
    <GradesClient
      classId={params.id}
      periodId={searchParams.period}
      evaluationId={searchParams.evaluation}
    />
  );
}
