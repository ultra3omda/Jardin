'use client';

import { MoreHorizontal, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import { createPortal } from 'react-dom';

import { cn } from '@/lib/utils';

/** Between the button and its menu, and between the menu and the edge of the screen. */
const GAP = 4;
const EDGE = 8;

export interface RowAction {
  label: string;
  icon?: LucideIcon;
  onSelect: () => void;
  /** Takes something away: written in red, under a line, the last of the menu. */
  isDestructive?: boolean;
  isDisabled?: boolean;
}

interface Props {
  /** What the actions are about: « Mouna Ayadi ». The button is called « Actions : Mouna Ayadi ». */
  name: string;
  /** What does not apply is left out: `isClosed && { … }`. Without any, there is no button. */
  actions: readonly (RowAction | false | null | undefined)[];
  className?: string;
}

/**
 * What can be done with one line of a list, behind one button (ADR 0023): the lines stay easy to
 * read, and « Supprimer » is not written twenty times on a page. An action that is done every
 * day, such as « Encaisser », keeps a button of its own beside it.
 *
 * The menu lies over the page and not in the table, which would cut it.
 */
export function RowMenu({ name, actions, className }: Props) {
  const t = useTranslations('common');
  const [isOpen, setOpen] = useState(false);
  const menuId = useId();
  const button = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => setOpen(false), []);
  const shown = actions.filter((action): action is RowAction => Boolean(action));
  if (shown.length === 0) return null;

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label={t('labelled', { label: t('actions'), value: name })}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={isOpen ? menuId : undefined}
        onClick={() => setOpen((was) => !was)}
        className={cn(
          'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-sunken hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
          isOpen && 'bg-sunken text-foreground',
          className,
        )}
      >
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
      {isOpen && button.current && (
        <Menu id={menuId} name={name} actions={shown} button={button.current} onClose={close} />
      )}
    </>
  );
}

interface MenuProps {
  id: string;
  name: string;
  actions: RowAction[];
  button: HTMLButtonElement;
  onClose: () => void;
}

function Menu({ id, name, actions, button, onClose }: MenuProps) {
  const layer = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  usePlace(menu, button);
  useCloseAway(layer, button, onClose);
  useEffect(() => (itemsOf(menu.current)[0] ?? menu.current)?.focus({ preventScroll: true }), []);

  function leave() {
    onClose();
    button.focus();
  }

  function choose(action: RowAction) {
    // First the focus: a window that opens gives it back to where it was, the button of the line.
    leave();
    action.onSelect();
  }

  function onKeyDown(event: KeyboardEvent) {
    if (event.key === 'Tab') return leave();
    const items = itemsOf(menu.current);
    const next = itemAfterKey(event.key, items);
    if (event.key !== 'Escape' && !next) return;
    event.preventDefault();
    event.stopPropagation();
    if (next) next.focus();
    else leave();
  }

  return createPortal(
    <div
      ref={layer}
      // React sends a click on to the line that holds the button: it must not open that line.
      onClick={(event) => event.stopPropagation()}
      onAuxClick={(event) => event.stopPropagation()}
    >
      {/* A press beside the menu closes it, and does nothing to what lies under. */}
      <div data-menu-veil className="fixed inset-0 z-50" onClick={leave} />
      <div
        ref={menu}
        id={id}
        role="menu"
        tabIndex={-1}
        aria-label={name}
        onKeyDown={onKeyDown}
        className="fixed z-50 min-w-48 max-w-72 rounded-lg border border-hairline bg-card py-1.5 shadow-floating duration-reveal ease-enter motion-safe:animate-in motion-safe:fade-in focus:outline-none"
      >
        {actions.map((action, index) => (
          <Item
            key={action.label}
            action={action}
            isApart={Boolean(action.isDestructive) && index > 0}
            onChoose={() => choose(action)}
          />
        ))}
      </div>
    </div>,
    // Over a window, the menu belongs to that window: anything else would be under it.
    button.closest('dialog') ?? document.body,
  );
}

interface ItemProps {
  action: RowAction;
  /** After a line, away from what it stands under. */
  isApart: boolean;
  onChoose: () => void;
}

function Item({ action, isApart, onChoose }: ItemProps) {
  const { label, icon: Icon, isDestructive, isDisabled } = action;
  return (
    <>
      {isApart && <div role="separator" className="my-1.5 border-t border-hairline" />}
      <button
        type="button"
        role="menuitem"
        tabIndex={-1}
        disabled={isDisabled}
        onClick={onChoose}
        className={cn(
          'flex min-h-11 w-full items-center gap-3 px-4 text-start text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring disabled:text-disabled',
          isDestructive
            ? 'text-negative hover:bg-negative-soft'
            : 'text-foreground hover:bg-accent',
        )}
      >
        {Icon && (
          <Icon
            className={cn('h-5 w-5 shrink-0', !isDestructive && 'text-muted-foreground')}
            aria-hidden="true"
          />
        )}
        {label}
      </button>
    </>
  );
}

const itemsOf = (menu: HTMLElement | null): HTMLButtonElement[] => [
  ...(menu?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []),
];

/** The arrows go round the menu; Home and End reach its ends. */
function itemAfterKey(key: string, items: HTMLButtonElement[]): HTMLButtonElement | undefined {
  const at = items.findIndex((item) => item === document.activeElement);
  const places: Record<string, number> = {
    ArrowDown: at + 1,
    ArrowUp: at - 1 + items.length,
    Home: 0,
    End: items.length - 1,
  };
  return Object.hasOwn(places, key) ? items[places[key]! % items.length] : undefined;
}

/** Under the button and ending where it ends; above it when there is no room below. */
function usePlace(menu: React.RefObject<HTMLElement>, button: HTMLElement): void {
  useLayoutEffect(() => {
    const element = menu.current;
    if (!element) return;
    const at = button.getBoundingClientRect();
    const { offsetWidth: width, offsetHeight: height } = element;
    const isRightToLeft = getComputedStyle(button).direction === 'rtl';
    const left = isRightToLeft ? at.left : at.right - width;
    const isRoomBelow = at.bottom + GAP + height + EDGE <= window.innerHeight;
    const top = isRoomBelow ? at.bottom + GAP : at.top - GAP - height;
    element.style.left = `${Math.max(EDGE, Math.min(left, window.innerWidth - width - EDGE))}px`;
    element.style.top = `${Math.max(EDGE, top)}px`;
  }, [menu, button]);
}

/** A press elsewhere closes the menu; so does a page that moves, since the menu does not follow. */
function useCloseAway(
  layer: React.RefObject<HTMLElement>,
  button: HTMLElement,
  onClose: () => void,
): void {
  useEffect(() => {
    const closeFromAway = ({ target }: Event) => {
      const isInside = layer.current?.contains(target as Node) || button.contains(target as Node);
      if (!isInside) onClose();
    };
    document.addEventListener('pointerdown', closeFromAway);
    document.addEventListener('scroll', closeFromAway, true);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('pointerdown', closeFromAway);
      document.removeEventListener('scroll', closeFromAway, true);
      window.removeEventListener('resize', onClose);
    };
  }, [layer, button, onClose]);
}
