import { CreateOrganizationForm } from './create-organization-form';

export const dynamic = 'force-dynamic';

export default function NewOrganizationPage() {
  return (
    <div className="mx-auto max-w-2xl py-2">
      <CreateOrganizationForm />
    </div>
  );
}
