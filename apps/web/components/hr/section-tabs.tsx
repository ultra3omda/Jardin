'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, type ComponentType } from 'react';

import { Tabs } from '@/components/ui/tabs';

/** The parts of a page, by the name `?tab=` gives them. The first one is shown by default. */
export type Sections = Record<string, { label: string; Section: ComponentType }>;

interface Props {
  /** Name of the group of tabs. */
  label: string;
  sections: Sections;
}

/**
 * The address says which part is shown: a link opens it and reloading keeps it. The page itself
 * is built once for everybody, so Next.js hands it no parameter: they are read in the browser.
 */
export function SectionTabs(props: Props) {
  return (
    <Suspense>
      <SectionOfTheAddress {...props} />
    </Suspense>
  );
}

/** Each part of the page brings its own title. */
function SectionOfTheAddress({ label, sections }: Props) {
  const asked = useSearchParams().get('tab') ?? '';
  const ids = Object.keys(sections);
  const active = ids.includes(asked) ? asked : ids[0];
  const { Section } = sections[active];
  return (
    <div className="space-y-6">
      <Tabs
        label={label}
        tabs={ids.map((id) => ({ id, label: sections[id].label }))}
        active={active}
        onChange={(id) => window.history.replaceState(null, '', `?tab=${id}`)}
      >
        <Section />
      </Tabs>
    </div>
  );
}
