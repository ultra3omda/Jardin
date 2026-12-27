'use client';

import { useLocale } from 'next-intl';
import {
  createContext,
  useContext,
  type HTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type TdHTMLAttributes,
  type ThHTMLAttributes,
} from 'react';

import { WideTable } from '@/components/ui/wide-table';
import { getPathname, Link, useRouter } from '@/i18n/routing';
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
 *           <Td>
 *             <RowLink>{invoice.family}</RowLink>
 *           </Td>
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
        // On a phone a heading takes two lines rather than push its column out of the screen.
        'h-10 bg-sunken px-3 text-sm font-medium text-muted-foreground md:whitespace-nowrap md:px-4',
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

/** The page a row leads to, for the link that stands in the row. */
const RowPage = createContext<string | undefined>(undefined);

/**
 * A row. With `href` or `onOpen` the whole row opens by a click anywhere on it; there is no
 * « See » link at its end. Its own buttons and links keep their job, and somebody who selects a
 * name to copy it opens nothing.
 *
 * A row that leads to a page (`href`) is a convenience for the pointer: it opens the page in
 * another tab for a click with Ctrl, ⌘ or Shift, or of the middle button, as a link does. The way
 * in for the keyboard and for a screen reader is the `RowLink` of its name cell: one stop for the
 * Tab key, one thing read out, and the menu of the browser on it. The row itself is not a stop.
 *
 * A row that opens a panel (`onOpen`) is the button itself: Tab reaches it, Enter and the space
 * bar open it, and the page that uses it gives it its name (`aria-label`).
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
    // Only a row that opens a panel is reached by the keyboard; Enter on one of its buttons is
    // for that button.
    if (!onOpen || event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      // What it opens may take the focus at once: the same press must not reach its button.
      event.preventDefault();
      open();
    }
  }

  return (
    <RowPage.Provider value={page}>
      <tr
        // A row that leads to a page is no stop: its `RowLink` is.
        tabIndex={onOpen ? 0 : undefined}
        onClick={clicked}
        onAuxClick={auxClicked}
        onKeyDown={keyPressed}
        className={cn(
          'cursor-pointer hover:bg-accent',
          onOpen
            ? 'focus-visible:bg-accent focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring'
            : // The row shows where the keyboard is, while the ring is on its link.
              'has-[a:focus-visible]:bg-accent',
          className,
        )}
        {...props}
      />
    </RowPage.Provider>
  );
}

interface RowLinkProps {
  /**
   * What opens, when the words of the cell do not say it by themselves: « Voir : 2026-000104 ».
   * It holds the words of the cell, so that who speaks to the screen can say what is read on it.
   */
  label?: string;
  className?: string;
  /** What names the row: the number of an invoice, the name of a pupil. */
  children: ReactNode;
}

/**
 * The link of a row that leads to a page, in the cell that names the row. It goes where the row
 * goes (`href` of its `Tr`), keeps the look of the words it holds, and is underlined under the
 * pointer and ringed under the keyboard. Out of such a row it is plain text.
 */
export function RowLink({ label, className, children }: RowLinkProps) {
  const page = useContext(RowPage);
  if (!page) return <>{children}</>;
  return (
    <Link
      href={page}
      aria-label={label}
      className={cn(
        'rounded-sm underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
        className,
      )}
    >
      {children}
    </Link>
  );
}

/**
 * For the heading and the cells of a column that a phone leaves out: a line then holds what
 * names it, what matters today and its menu. The rest is written under the name (`UnderName`).
 */
export const WIDE_ONLY = 'hidden md:table-cell';

/** On a phone, what the columns left out would have said. */
export function UnderName({ children }: { children: ReactNode }) {
  return (
    <div className="mt-0.5 text-sm font-normal text-muted-foreground md:hidden">{children}</div>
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
        'h-11 border-t border-hairline px-3 md:px-4',
        isNumber && 'whitespace-nowrap text-end tabular-nums',
        className,
      )}
      {...props}
    />
  );
}
