import { useId, type ReactNode } from 'react';

/** One subject of the page of a school. */
export function SchoolSection({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-4 rounded-lg border bg-card p-6">
      <h2 id={id} className="text-lg font-semibold text-navy-900">
        {title}
      </h2>
      {children}
    </section>
  );
}
