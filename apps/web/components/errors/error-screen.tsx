import { TriangleAlert } from 'lucide-react';
import type { ReactNode } from 'react';

import { Illustration } from '@/components/ui/illustration';
import type { SpotName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

/** Width of the picture, in pixels. */
const PICTURE_WIDTH = 160;

interface ErrorScreenProps {
  title: string;
  /** What happened, and what the person can do about it. */
  text: string;
  /** The ways out: buttons and links. */
  children: ReactNode;
  /** `alert` when it takes the place of a page already shown, for screen readers. */
  role?: 'alert';
  /** The picture drawn for this page. It takes the place of the warning sign. */
  illustration?: SpotName;
  className?: string;
}

/** Stands for a page that cannot be shown. */
export function ErrorScreen({
  title,
  text,
  children,
  role,
  illustration,
  className,
}: ErrorScreenProps) {
  return (
    <div role={role} className={cn('flex items-center justify-center p-6', className)}>
      <div className="w-full max-w-md rounded-xl border border-paper-100 bg-white p-8 text-center shadow-sm">
        {illustration ? (
          <Illustration name={illustration} width={PICTURE_WIDTH} isEager className="mx-auto mb-4" />
        ) : (
          <div
            aria-hidden="true"
            className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-negative-soft"
          >
            <TriangleAlert className="h-6 w-6 text-negative" />
          </div>
        )}
        <h1 className="mb-2 text-lg font-semibold text-navy-900">{title}</h1>
        <p className="mb-6 text-sm text-ink-500">{text}</p>
        <div className="flex flex-col gap-2">{children}</div>
      </div>
    </div>
  );
}
