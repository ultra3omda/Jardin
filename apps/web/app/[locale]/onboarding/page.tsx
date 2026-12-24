import { PageTexts } from '@/components/i18n/page-texts';
import type { Locale } from '@/i18n';

import { OnboardingWizard } from './onboarding-wizard';

export const dynamic = 'force-dynamic';

export default function OnboardingPage({ params }: { params: { locale: Locale } }) {
  return (
    <PageTexts locale={params.locale} domains={['onboarding']}>
      <OnboardingWizard />
    </PageTexts>
  );
}
