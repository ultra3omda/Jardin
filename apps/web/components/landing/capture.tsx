import { useLocale } from 'next-intl';

import type { Locale } from '@/i18n';
import { captureFiles, type CaptureName } from '@/lib/illustrations/captures';
import { cn } from '@/lib/utils';

interface CaptureProps {
  name: CaptureName;
  alt: string;
  /** Width on the page, in pixels: the height follows the screen. */
  width: number;
  /** For a screen as wide as its place rather than `width`. */
  sizes?: string;
  /** For a screen seen as soon as the page opens. */
  isEager?: boolean;
  className?: string;
}

/** A real screen of Klasso, in the language of the page. */
function Capture({ name, alt, width, sizes, isEager = false, className }: CaptureProps) {
  const { src, srcSet, ratio } = captureFiles(name, useLocale() as Locale);
  return (
    // As for the drawings: every file is shipped at its final sizes, and the browser chooses.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      srcSet={srcSet}
      sizes={sizes ?? `${width}px`}
      width={width}
      height={Math.round(width / ratio)}
      alt={alt}
      loading={isEager ? 'eager' : 'lazy'}
      decoding="async"
      draggable={false}
      className={cn('block h-auto w-full select-none', className)}
    />
  );
}

/** A screen of the application, held in a phone. */
export function PhoneCapture({ className, ...capture }: CaptureProps) {
  return (
    <div className={cn('rounded-[1.75rem] bg-night p-1.5 shadow-modal', className)}>
      <Capture {...capture} className="rounded-[1.375rem]" />
    </div>
  );
}

/** A screen of the site, on a computer. */
export function ComputerCapture({ className, ...capture }: CaptureProps) {
  return (
    <div className={cn('rounded-2xl bg-night p-1.5 shadow-floating sm:p-2', className)}>
      <Capture {...capture} className="rounded-lg" />
    </div>
  );
}
