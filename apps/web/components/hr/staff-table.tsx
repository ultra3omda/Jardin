import type { ReactNode } from 'react';

interface Props {
  /** What is listed, for screen readers. */
  label: string;
  columns: readonly string[];
  /** The rows. */
  children: ReactNode;
}

/** The table of the staff file: the same for everything that is kept there. */
export function StaffTable({ label, columns, children }: Props) {
  return (
    // Wider than a phone: the keyboard has to reach it to scroll it, even when it holds no button.
    <div
      role="group"
      aria-label={label}
      tabIndex={0}
      className="overflow-x-auto rounded-xl border bg-white shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <table aria-label={label} className="w-full text-sm">
        <thead>
          <tr className="border-b bg-slate-50 text-start text-xs font-semibold text-navy-700">
            {columns.map((column) => (
              <th key={column} scope="col" className="px-4 py-3 text-start">
                {column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
