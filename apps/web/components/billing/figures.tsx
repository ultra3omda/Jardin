export interface Figure {
  label: string;
  value: string;
  /** How many it is made of: « 3 factures ». */
  note?: string;
}

/** The few amounts that sum up a page about money. Four at most: more are not read. */
export function Figures({ label, figures }: { label: string; figures: Figure[] }) {
  return (
    <div role="group" aria-label={label}>
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {figures.map(({ label: name, value, note }) => (
          <div
            key={name}
            className="rounded-xl border border-paper-100 bg-white p-5 shadow-sm xl:px-4 2xl:px-5"
          >
            <dt className="text-sm text-muted-foreground">{name}</dt>
            {/* Four beside the menu leave less room to each than two on a tablet. */}
            <dd className="mt-1 text-2xl font-semibold tabular-nums text-navy-900 xl:text-lg 2xl:text-2xl">
              {value}
            </dd>
            {note && <dd className="mt-1 text-sm text-muted-foreground">{note}</dd>}
          </div>
        ))}
      </dl>
    </div>
  );
}
