import { CreateTenantForm } from './create-tenant-form';

export const dynamic = 'force-dynamic';

export default function NewTenantPage() {
  return (
    <div className="mx-auto max-w-2xl">
      <CreateTenantForm />
    </div>
  );
}
