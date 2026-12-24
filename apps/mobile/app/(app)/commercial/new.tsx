import { NewOrganizationForm } from '@/components/commercial/new-organization-form';
import { OrganizationCreated } from '@/components/commercial/organization-created';
import { useCreateOrganization } from '@/lib/api/commercial';

/** A sales agent registers a school. Once it is done, the link for its director is shown. */
export default function NewOrganizationScreen() {
  const creation = useCreateOrganization();
  return creation.isSuccess ? (
    <OrganizationCreated created={creation.data} sent={creation.variables} />
  ) : (
    <NewOrganizationForm creation={creation} />
  );
}
