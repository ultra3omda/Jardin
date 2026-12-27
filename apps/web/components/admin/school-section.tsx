import { useId, type ReactNode } from 'react';

import { Surface } from '@/components/ui/card';

/** One subject of the page of a school. */
export function SchoolSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <Surface asChild className="space-y-4">
      <section aria-labelledby={id}>
        <h2 id={id} className="text-lg font-semibold leading-[1.625rem] text-foreground">
          {title}
        </h2>
        {children}
      </section>
    </Surface>
  );
}
