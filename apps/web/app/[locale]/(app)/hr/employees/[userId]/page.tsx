import { EmployeeFilePage } from '@/components/hr/employee-file-page';

/** The employee is in the address: the page is not built beforehand. */
export const dynamic = 'force-dynamic';

interface PageProps {
  params: { userId: string };
}

export default function Page({ params }: PageProps) {
  return <EmployeeFilePage userId={params.userId} />;
}
