'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

import { useOpenDialogs } from '@/lib/ui/open-dialogs';
import {
  TOAST_DURATION_MS,
  useToastStore,
  type Toast,
  type ToastVariant,
} from '@/lib/ui/use-toast';
import { cn } from '@/lib/utils';

// Opaque: a message may lie over a table or a form.
const VARIANT_CLASSES: Record<ToastVariant, string> = {
  success: 'border-green-500/40 bg-green-50 text-green-900',
  error: 'border-destructive/40 bg-red-50 text-destructive',
  info: 'border-navy-500/30 bg-slate-50 text-navy-900',
};

/**
 * The short messages that follow an action (`useToast`). Mounted once, in the back-office.
 *
 * An open dialog hides whatever is outside it, and takes it away from the pointer and from
 * screen readers: the messages then show inside the dialog in front.
 */
export function Toaster() {
  const toasts = useToastStore((s) => s.toasts);
  const clear = useToastStore((s) => s.clear);
  const front = useOpenDialogs((s) => s.dialogs.at(-1));

  // They are about the session that ends here: the next person must not read them.
  useEffect(() => clear, [clear]);

  return (
    <>
      <Messages toasts={front ? [] : toasts} />
      {front && createPortal(<Messages toasts={toasts} />, front)}
    </>
  );
}

/** Both regions stay in the page, even empty: a screen reader only reads out what is added. */
function Messages({ toasts }: { toasts: Toast[] }) {
  const failures = toasts.filter((toast) => toast.variant === 'error');
  const others = toasts.filter((toast) => toast.variant !== 'error');

  return (
    // At the top on phones, where the keyboard or the buttons of a form fill the bottom.
    <div className="pointer-events-none fixed inset-x-4 top-4 z-[100] flex flex-col gap-2 sm:bottom-4 sm:end-4 sm:start-auto sm:top-auto sm:w-96">
      <div role="status" aria-atomic="false" className="flex flex-col gap-2">
        {others.map((toast) => (
          <Message key={toast.id} toast={toast} />
        ))}
      </div>
      <div role="alert" aria-atomic="false" className="flex flex-col gap-2">
        {failures.map((toast) => (
          <Message key={toast.id} toast={toast} />
        ))}
      </div>
    </div>
  );
}

function Message({ toast: { id, message, variant } }: { toast: Toast }) {
  const t = useTranslations('common');
  const dismiss = useToastStore((s) => s.dismiss);
  const [isHeld, setIsHeld] = useState(false);
  const stays = variant === 'error' || isHeld;

  useEffect(() => {
    if (stays) return undefined;
    const timer = setTimeout(() => dismiss(id), TOAST_DURATION_MS);
    return () => clearTimeout(timer);
  }, [stays, id, dismiss]);

  return (
    <div
      onMouseEnter={() => setIsHeld(true)}
      onMouseLeave={() => setIsHeld(false)}
      onFocus={() => setIsHeld(true)}
      onBlur={() => setIsHeld(false)}
      className={cn(
        'pointer-events-auto flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm shadow-lg',
        VARIANT_CLASSES[variant],
      )}
    >
      <span className="min-w-0 break-words">{message}</span>
      <button
        type="button"
        onClick={() => dismiss(id)}
        className="-my-1.5 -me-2 shrink-0 rounded-md p-1.5 hover:bg-black/5"
        aria-label={t('closeMessage')}
      >
        <X className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}
