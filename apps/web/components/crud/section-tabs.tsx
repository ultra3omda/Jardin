'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, type ComponentType } from 'react';

import { Tabs } from '@/components/ui/tabs';

/** The parts of a page, by the name `?tab=` gives them. The first one is shown by default. */
export type Sections<P extends object = object> = Record<
  string,
  { label: string; Section: ComponentType<P> }
>;

interface Shown<P extends object> {
  /** Name of the group of tabs. */
  label: string;
  sections: Sections<P>;
  /** What every part is given: who may write there. */
  sectionProps?: P;
}

/** Parts that ask for something must be given it; parts that ask for nothing need no `sectionProps`. */
type Props<P extends object> =
  | (Shown<P> & { sectionProps: P })
  | (Shown<object> & { sectionProps?: undefined });

/**
 * The address says which part is shown: a link opens it and reloading keeps it. The page itself
 * is built once for everybody, so Next.js hands it no parameter: they are read in the browser.
 */
export function SectionTabs<P extends object = object>({
  label,
  sections,
  sectionProps,
}: Props<P>) {
  return (
    <Suspense>
      <SectionOfTheAddress<P>
        label={label}
        // A part that asks for nothing takes whatever it is given.
        sections={sections as Sections<P>}
        sectionProps={sectionProps}
      />
    </Suspense>
  );
}

/** Each part of the page brings its own title. */
function SectionOfTheAddress<P extends object>({ label, sections, sectionProps }: Shown<P>) {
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
        <Section {...(sectionProps as P)} />
      </Tabs>
    </div>
  );
}
