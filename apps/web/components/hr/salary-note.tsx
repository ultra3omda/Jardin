import type { ReactNode } from 'react';

/** Since when a salary is paid, or what comes after it: under the amount, and quieter. */
export function SalaryNote({ children }: { children: ReactNode }) {
  return <span className="block text-sm text-muted-foreground">{children}</span>;
}
