import { illustrationFiles, type IllustrationName } from '@/lib/illustrations/catalogue';
import { cn } from '@/lib/utils';

interface IllustrationProps {
  name: IllustrationName;
  /** Width on the page, in pixels: the height follows the picture. */
  width: number;
  /** Left out, the picture only decorates the text beside it and a screen reader skips it. */
  alt?: string;
  /** For a picture as wide as its place rather than `width`: what the browser needs to choose a file. */
  sizes?: string;
  /** For a picture seen as soon as the page opens. */
  isEager?: boolean;
  className?: string;
}

/** One of the pictures of Klasso, at the size its place needs. */
export function Illustration({
  name,
  width,
  alt = '',
  sizes,
  isEager = false,
  className,
}: IllustrationProps) {
  const { src, srcSet, ratio } = illustrationFiles(name);
  return (
    // Next's own picture is switched off in next.config (every file is shipped at its final
    // size), and it cannot offer two files to choose from.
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
      className={cn('h-auto max-w-full select-none', className)}
    />
  );
}
