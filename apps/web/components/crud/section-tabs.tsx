'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, type ComponentType, type ReactNode } from 'react';

import { PageHeader } from '@/components/ui/page-header';
import { PagePartProvider } from '@/components/ui/page-part';
import { Tabs } from '@/components/ui/tabs';

/** The parts of a page, by the name `?tab=` gives them. The first one is shown by default. */
export type Sections<P extends object = object> = Record<
  string,
  { label: string; Section: ComponentType<P> }
>;

interface Shown<P extends object> {
  /** Title of the page, and name of the group of tabs. */
  label: string;
  /** One sentence of help under the title. */
  description?: ReactNode;
  /** Between the title and the tabs, what holds for every part: a notice. */
  notice?: ReactNode;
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
  sections,
  sectionProps,
  ...head
}: Props<P>) {
  return (
    <Suspense>
      <SectionOfTheAddress<P>
        {...head}
        // A part that asks for nothing takes whatever it is given.
        sections={sections as Sections<P>}
        sectionProps={sectionProps}
      />
    </Suspense>
  );
}

/** The title of the page never moves; each part brings its own under the tabs. */
function SectionOfTheAddress<P extends object>({
  label,
  description,
  notice,
  sections,
  sectionProps,
}: Shown<P>) {
  const asked = useSearchParams().get('tab') ?? '';
  const ids = Object.keys(sections);
  const active = ids.includes(asked) ? asked : ids[0];
  const { Section } = sections[active];
  return (
    <div className="space-y-6">
      <PageHeader title={label} description={description} />
      {notice}
      <Tabs
        label={label}
        tabs={ids.map((id) => ({ id, label: sections[id].label }))}
        active={active}
        onChange={(id) => window.history.replaceState(null, '', `?tab=${id}`)}
      >
        <PagePartProvider value>
          <Section {...(sectionProps as P)} />
        </PagePartProvider>
      </Tabs>
    </div>
  );
}
