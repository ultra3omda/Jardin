'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useId, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { useModalDialog } from '@/components/ui/use-modal-dialog';
import { cn } from '@/lib/utils';

/** Width of the panel from the `sm` breakpoint up. */
const PANEL_WIDTH = {
  sm: 'max-w-sm',
  md: 'sm:max-w-md',
  lg: 'sm:max-w-lg',
  xl: 'sm:max-w-xl',
} as const;

export interface ModalProps {
  open: boolean;
  /** Called by the close button, Escape, a press around the panel and the back gesture. */
  onClose: () => void;
  title: ReactNode;
  /** One or two sentences under the title, read out when the dialog opens. */
  description?: ReactNode;
  /** `sm` stays a small card on phones; the others fill the screen there. */
  size?: keyof typeof PANEL_WIDTH;
  /**
   * Whether Escape, a press around the panel and the back gesture close it. Left out, they do
   * until something is typed in it: only the buttons can then lose that.
   */
  dismissible?: boolean;
  /** While what it sent is not answered: nothing closes it, or a refusal would not be read. */
  isBusy?: boolean;
  /** `false` when the buttons of the dialog already are the only two answers. */
  closeButton?: boolean;
  children: ReactNode;
}

/**
 * The one dialog of the web app. The title and the action bar stay on screen while the
 * content between them scrolls; the focus enters the first field and goes back to the
 * element that opened it.
 *
 *   <Modal open={creating} title="Nouvelle annonce" onClose={close} isBusy={save.isPending}>
 *     <form onSubmit={submit} className="space-y-4">
 *       …fields…
 *       <ModalActions>
 *         <Button type="button" variant="outline" onClick={close} disabled={save.isPending}>
 *           Annuler
 *         </Button>
 *         <Button type="submit" disabled={save.isPending}>Publier</Button>
 *       </ModalActions>
 *     </form>
 *   </Modal>
 *
 * To convert a hand-written dialog: remove its overlay, its panel, its title row with the
 * ✕ and any `max-height`; keep the `<form>` as it is; turn the row of buttons into
 * `ModalActions`, as the last child of the form. For a yes/no question, use `ConfirmDialog`.
 */
export function Modal({ open, ...props }: ModalProps) {
  // The content is unmounted on close, so a form reopens empty.
  return open ? <OpenModal {...props} /> : null;
}

function OpenModal({
  onClose,
  title,
  description,
  size = 'md',
  dismissible,
  isBusy = false,
  closeButton = true,
  children,
}: Omit<ModalProps, 'open'>) {
  const t = useTranslations('common');
  const id = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const [isTyped, setIsTyped] = useState(false);
  const dialogProps = useModalDialog({
    onClose,
    dismissible: !isBusy && (dismissible ?? !isTyped),
    focusWithin: bodyRef,
  });
  const isCard = size === 'sm';

  return (
    <dialog
      {...dialogProps}
      aria-labelledby={`${id}-title`}
      aria-describedby={description ? `${id}-description` : undefined}
      className={cn(
        // `!m-0`: a parent with `space-y-*` would push the dialog down.
        'fixed inset-0 !m-0 h-full max-h-none w-full max-w-none items-center justify-center bg-scrim text-foreground backdrop:bg-transparent open:flex',
        isCard ? 'p-4' : 'sm:p-4',
      )}
    >
      <div
        className={cn(
          'flex max-h-full w-full flex-col overflow-hidden bg-card shadow-modal',
          isCard ? 'rounded-2xl' : 'h-full sm:h-auto sm:rounded-2xl',
          PANEL_WIDTH[size],
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 px-6 pb-3 pt-6">
          <div className="min-w-0 break-words">
            <h2 id={`${id}-title`} className="text-lg font-semibold text-foreground">
              {title}
            </h2>
            {description && (
              <p id={`${id}-description`} className="mt-1 text-sm text-muted-foreground">
                {description}
              </p>
            )}
          </div>
          {closeButton && (
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="-me-2 -mt-1.5 shrink-0"
              aria-label={t('closeWindow')}
              disabled={isBusy}
              onClick={onClose}
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </Button>
          )}
        </div>
        {/* `scroll-pb-24` keeps a field reached with Tab from hiding behind the action bar.
            The padding is on the inner element: on the scroller, it would lift that bar. */}
        <div className="min-h-0 flex-1 scroll-pb-24 overflow-y-auto">
          <div ref={bodyRef} className="px-6 pb-6 pt-1" onChange={() => setIsTyped(true)}>
            {children}
          </div>
        </div>
      </div>
    </dialog>
  );
}

/**
 * Buttons of a `Modal`, always visible at the bottom of the panel. Must be the last child
 * of the content, or of the form that fills it: it takes over the padding below.
 */
export function ModalActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        // `!-mb-6`: a form with `space-y-*` resets the bottom margin of its children.
        'sticky bottom-0 z-10 -mx-6 !-mb-6 mt-6 flex flex-wrap justify-end gap-2 border-t border-hairline bg-card px-6 py-4',
        className,
      )}
    >
      {children}
    </div>
  );
}
