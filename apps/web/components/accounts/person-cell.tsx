import type { ReactNode } from 'react';

import { Td, UnderName } from '@/components/ui/data-table';
import { initialsOf } from '@/lib/ui/initials';
import { cn } from '@/lib/utils';

interface Props {
  person: { firstName: string; lastName: string };
  /** The account is closed: its name is written pale. */
  isClosed: boolean;
  /** On a phone, what stands under the name: the address. */
  detail: ReactNode;
}

/** Who a line is about, in a list of accounts: the initials, then the name. */
export function PersonCell({ person: { firstName, lastName }, isClosed, detail }: Props) {
  return (
    <Td className="py-2">
      <span className="flex items-center gap-3">
        <span
          aria-hidden="true"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary"
        >
          {initialsOf(firstName, lastName)}
        </span>
        <span className="min-w-0">
          <span
            className={cn('font-medium', isClosed ? 'text-muted-foreground' : 'text-foreground')}
          >
            {firstName} {lastName}
          </span>
          <UnderName>
            <span className="[overflow-wrap:anywhere]">{detail}</span>
          </UnderName>
        </span>
      </span>
    </Td>
  );
}
