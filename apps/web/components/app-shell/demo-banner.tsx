'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Notice } from '@/components/ui/notice';
import { useAuthStore } from '@/lib/auth/use-auth-store';

/** The schools that the API writes again every night, and no other: the text must be true. */
export const DEMO_SCHOOLS = ['demo-ecole', 'demo-maternelle'];

/** Where the tab remembers that this person has read the notice. */
const readKey = (userId: string) => `klasso:demo-notice-read:${userId}`;

/** A browser that refuses to remember (private window, full storage) shows the notice again. */
function wasRead(userId: string): boolean {
  try {
    return window.sessionStorage.getItem(readKey(userId)) !== null;
  } catch {
    return false;
  }
}

function rememberRead(userId: string): void {
  try {
    window.sessionStorage.setItem(readKey(userId), '1');
  } catch {
    // Hidden until the page is loaded again: that is all a browser without memory can do.
  }
}

/**
 * On every page of a demo school: other visitors write there, and it is erased at night. Said
 * as something planned, not as a failure; once read, it can be put away until the tab is closed
 * or somebody else signs in.
 */
export function DemoBanner() {
  const t = useTranslations('demo');
  const slug = useAuthStore((s) => s.tenant?.slug);
  const userId = useAuthStore((s) => s.user?.id);
  const [hiddenFor, setHiddenFor] = useState<string | null>(null);

  if (!slug || !userId || !DEMO_SCHOOLS.includes(slug)) return null;
  if (hiddenFor === userId || wasRead(userId)) return null;

  function hide(reader: string) {
    rememberRead(reader);
    setHiddenFor(reader);
  }

  return (
    <aside aria-label={t('schoolLabel')} className="px-4 pb-1 sm:px-6 lg:px-8 print:hidden">
      <Notice
        announce={false}
        title={t('schoolLabel')}
        action={
          <button
            type="button"
            onClick={() => hide(userId)}
            aria-label={t('hideNotice')}
            className="-my-2.5 -me-2 flex h-11 w-11 items-center justify-center rounded-md hover:bg-info/10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-info"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        }
      >
        {t('notice')}
      </Notice>
    </aside>
  );
}
