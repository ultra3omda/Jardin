import { StudentDetail } from './student-detail';

/**
 * V2 — Module Élèves : page détail `/students/[id]`.
 * V3-A — Les parents liés font partie de la fiche.
 */
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { id: string };
}

export default function StudentDetailPage({ params }: PageProps) {
  return <StudentDetail id={params.id} />;
}
