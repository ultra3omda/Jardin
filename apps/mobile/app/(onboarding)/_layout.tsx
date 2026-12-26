import { Stack } from 'expo-router';

import { SECTION_PAGES } from '@/components/ui/page-header';

/** The code of a school, then what its direction settles first: each writes its title itself. */
export default function OnboardingLayout() {
  return <Stack screenOptions={SECTION_PAGES} />;
}
