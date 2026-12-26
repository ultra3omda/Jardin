'use client';

import { useLocale } from 'next-intl';
import type {
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactNode,
  TdHTMLAttributes,
  ThHTMLAttributes,
} from 'react';

import { WideTable } from '@/components/ui/wide-table';
import { getPathname, useRouter } from '@/i18n/routing';
import { cn } from '@/lib/utils';

/** `MouseEvent.button` of the wheel: on a link, it opens another tab. */
const MIDDLE_BUTTON = 1;

/** What already answers a click by itself inside a row. */
const OWN_CONTROLS =
  'a, button, input, select, textarea, label, summary, dialog, [role="button"], [role="dialog"], [role="menu"]';

interface TableProps {
  /** What the rows are, for screen readers: « Factures ». */
  label: string;
  /** The rows shown are those of before: the new ones are on their way. */
  isStale?: boolean;
  className?: string;
  /** For the box around it: a height, when there may be hundreds of lines. */
  boxClassName?: string;
  /** `TableHead` and `TableBody`. */
  children: ReactNode;
}

/**
 * The table of the site (design-system/klasso/MASTER.md § 7.1): one header for all, dense rows,
 * and rows that open with a click. It scrolls sideways in the box of `WideTable`.
 *
 *   <Table label={t('invoices')}>
 *     <TableHead>
 *       <Th>{t('family')}</Th>
 *       <Th isNumber>{t('amount')}</Th>
 *     </TableHead>
 *     <TableBody>
 *       {invoices.map((invoice) => (
 *         <Tr key={invoice.id} href={`/billing/${invoice.id}`}>
 *           <Td>{invoice.family}</Td>
 *           <Td isNumber>{money(invoice.amount)}</Td>
 *         </Tr>
 *       ))}
 *     </TableBody>
 *   </Table>
 */
export function Table({ label, isStale, className, boxClassName, children }: TableProps) {
  return (
    <WideTable label={label} isStale={isStale} className={className} boxClassName={boxClassName}>
      {children}
    </WideTable>
  );
}

/** The one line of headings: its children are `Th`. */
export function TableHead({
  className,
  children,
  ...props
}: HTMLAttributes<HTMLTableSectionElement>) {
  return (
    <thead className={className} {...props}>
      <tr>{children}</tr>
    </thead>
  );
}

interface ThProps extends ThHTMLAttributes<HTMLTableCellElement> {
  /** Amounts and counts end on the same line as their cells. */
  isNumber?: boolean;
  /** The buttons of a row need no heading to be seen, only one to be heard. */
  isActions?: boolean;
}

/** The heading of a column: pale, without capitals, starting where its cells start. */
export function Th({ isNumber, isActions, className, children, ...props }: ThProps) {
  return (
    <th
      scope="col"
      className={cn(
        'h-10 whitespace-nowrap bg-sunken px-4 text-sm font-medium text-muted-foreground',
        isNumber ? 'text-end' : 'text-start',
        className,
      )}
      {...props}
    >
      {isActions ? <span className="sr-only">{children}</span> : children}
    </th>
  );
}

export function TableBody(props: HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody {...props} />;
}

interface TrProps extends HTMLAttributes<HTMLTableRowElement> {
  /** The page of what the row shows: the whole row leads there. */
  href?: string;
  /** What opening the row does, when it is not a page: a dialog, a panel. */
  onOpen?: () => void;
}

/**
 * A row. With `href` or `onOpen` the whole row opens, by a click anywhere on it or by Enter once
 * the Tab key has reached it; there is no « See » link at its end. Its own buttons and links keep
 * their job, and somebody who selects a name to copy it opens nothing. A row that leads to a page
 * opens it in another tab for a click with Ctrl, ⌘ or Shift, or of the middle button, as a link.
 */
export function Tr({ href, onOpen, ...props }: TrProps) {
  if (!(href ?? onOpen)) return <tr {...props} />;
  return <OpeningTr href={href} onOpen={onOpen} {...props} />;
}

/** A click that is for the row: not on one of its buttons, not the end of a selection. */
function isForTheRow(event: MouseEvent<HTMLTableRowElement>): boolean {
  const control = (event.target as Element).closest(OWN_CONTROLS);
  const isOnOwnControl = control !== null && event.currentTarget.contains(control);
  const isSelecting = Boolean(window.getSelection()?.toString());
  return !event.defaultPrevented && !isOnOwnControl && !isSelecting;
}

/** Opens a page of the site in another tab, in the language of this one. */
function useOpenElsewhere(): (href: string) => void {
  const locale = useLocale();
  return (href) => window.open(getPathname({ href, locale }), '_blank', 'noopener,noreferrer');
}

function OpeningTr({ href, onOpen, className, onClick, onAuxClick, onKeyDown, ...props }: TrProps) {
  const router = useRouter();
  const openElsewhere = useOpenElsewhere();
  /** The page to open beside this one. A row that opens a panel has none. */
  const page = onOpen ? undefined : href;

  function open() {
    if (onOpen) onOpen();
    else if (href) router.push(href);
  }

  function clicked(event: MouseEvent<HTMLTableRowElement>) {
    onClick?.(event);
    if (!isForTheRow(event)) return;
    const asksElsewhere = event.ctrlKey || event.metaKey || event.shiftKey;
    if (page && asksElsewhere) openElsewhere(page);
    else open();
  }

  /** The middle button sends no `click`: it is heard here. The right one is for the browser. */
  function auxClicked(event: MouseEvent<HTMLTableRowElement>) {
    onAuxClick?.(event);
    if (event.button === MIDDLE_BUTTON && page && isForTheRow(event)) openElsewhere(page);
  }

  function keyPressed(event: KeyboardEvent<HTMLTableRowElement>) {
    onKeyDown?.(event);
    // Enter on a button of the row is for that button.
    if (event.target !== event.currentTarget) return;
    // A row that leads to a page answers Enter, as a link does; one that opens a panel answers
    // the space bar too, as a button does.
    if (event.key === 'Enter') {
      // What it opens may take the focus at once: the same press must not reach its button.
      if (onOpen) event.preventDefault();
      open();
    } else if (event.key === ' ' && onOpen) {
      event.preventDefault();
      open();
    }
  }

  return (
    <tr
      tabIndex={0}
      onClick={clicked}
      onAuxClick={auxClicked}
      onKeyDown={keyPressed}
      className={cn(
        'cursor-pointer hover:bg-accent focus-visible:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
        className,
      )}
      {...props}
    />
  );
}

interface TdProps extends TdHTMLAttributes<HTMLTableCellElement> {
  /** Compared from its last figure: it ends on the same line as the others. */
  isNumber?: boolean;
}

/** A cell of a dense row: 44 pixels, the height a finger needs. */
export function Td({ isNumber, className, ...props }: TdProps) {
  return (
    <td
      className={cn(
        'h-11 border-t border-hairline px-4',
        isNumber && 'whitespace-nowrap text-end tabular-nums',
        className,
      )}
      {...props}
    />
  );
}
