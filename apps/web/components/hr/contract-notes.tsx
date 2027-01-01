import { StatusIcon } from '@/components/ui/status-icon';

import type { ContractNotes as Notes } from './contract-text';

/** Under a contract, one line each: what it says, then what the direction has to do about it. */
export function ContractNotes({ facts, toHandle }: Notes) {
  if (facts.length + toHandle.length === 0) return null;
  return (
    <ul className="mt-1 max-w-prose space-y-0.5 text-sm font-normal text-muted-foreground">
      {facts.map((fact) => (
        <li key={fact}>{fact}</li>
      ))}
      {toHandle.map((text) => (
        <li key={text} className="flex gap-1.5 text-caution">
          <StatusIcon role="caution" className="mt-0.5 h-4 w-4 shrink-0" />
          {text}
        </li>
      ))}
    </ul>
  );
}
