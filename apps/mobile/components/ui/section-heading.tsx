import { Stack } from 'expo-router';
import { useMemo } from 'react';

import { ScreenHeader, Text, useArabicFaces } from '@klasso/ui-mobile';
import { useAuthStore } from '@/lib/auth/store';
import { hasTabFor } from '@/lib/tabs';
import { pageHeader } from './page-header';

interface SectionHeadingProps {
  /** Its folder, as its tab is named. */
  section: string;
  title: string;
  subtitle?: string;
}

/**
 * The head of the first screen of a section, in one of the two forms a screen has. For those whose
 * tab it is, the title is written in the page. Who has no tab for it came from « Plus » or from a
 * shortcut, and an iPhone has no button to go back: the bar of a page gives them the way back.
 */
export function SectionHeading({ section, title, subtitle }: SectionHeadingProps) {
  const role = useAuthStore((s) => s.user?.role);
  const hasTab = !role || hasTabFor(role, section);
  const hasArabicFaces = useArabicFaces();
  const bar = useMemo(() => pageHeader(title, hasArabicFaces), [title, hasArabicFaces]);
  if (hasTab) return <ScreenHeader title={title} help={subtitle} />;
  return (
    <>
      <Stack.Screen options={bar} />
      {subtitle ? (
        <Text variant="hint" tone="muted" style={{ marginBottom: 16 }}>
          {subtitle}
        </Text>
      ) : null}
    </>
  );
}
