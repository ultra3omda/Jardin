'use client';

import { useState, type ComponentType } from 'react';

import { Tabs } from '@/components/ui/tabs';

/** The parts of a page, by the name `?tab=` gives them. The first one is shown by default. */
export type Sections = Record<string, { label: string; Section: ComponentType }>;

interface Props {
  /** Name of the group of tabs. */
  label: string;
  sections: Sections;
  /** From the address: any text. */
  asked?: string;
}

/** Each part of the page brings its own title. */
export function SectionTabs({ label, sections, asked }: Props) {
  const ids = Object.keys(sections);
  const [active, setActive] = useState(asked && ids.includes(asked) ? asked : ids[0]);
  const { Section } = sections[active];
  return (
    <div className="space-y-6">
      <Tabs
        label={label}
        tabs={ids.map((id) => ({ id, label: sections[id].label }))}
        active={active}
        onChange={setActive}
      >
        <Section />
      </Tabs>
    </div>
  );
}
