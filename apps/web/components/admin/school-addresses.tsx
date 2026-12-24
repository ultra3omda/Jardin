import { CopyLink } from '@/components/admin/copy-link';
import { SchoolSection } from '@/components/admin/school-section';
import { getAppUrl, getMobileWebUrl } from '@/lib/config/public-urls';

/** What the people of a school need to find it, on the site and in the application. */
export function SchoolAddresses({ slug }: { slug: string }) {
  return (
    <SchoolSection title="Adresses à communiquer">
      <CopyLink label="Page de connexion" url={`${getAppUrl()}/t/${slug}/login`} canOpen />
      <CopyLink
        label="Application mobile"
        url={getMobileWebUrl()}
        note={`L'application demande un code école : ${slug}`}
        canOpen
      />
    </SchoolSection>
  );
}
