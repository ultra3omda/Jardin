import type { IllustrationName } from '@/components/ui/illustration-names';
import { cn } from '@/lib/utils';

const FOLDER = '/illustrations';

/** Width over height. A small picture is square; a scene has the shape of where it hangs. */
const SQUARE = 1;
const SCENE_RATIOS: Array<[names: RegExp, ratio: number]> = [
  [/^(?:accueil-|entree-portail-haut$)/, 4 / 5],
  [/^activite-/, 16 / 9],
  [/^scene-/, 3 / 2],
];

function ratioOf(name: IllustrationName): number {
  return SCENE_RATIOS.find(([names]) => names.test(name))?.[1] ?? SQUARE;
}

export interface IllustrationProps {
  name: IllustrationName;
  /** Its width in pixels; its height follows from its shape. */
  size: number;
  /** What it shows, when the page does not say it beside. Left out, it decorates. */
  alt?: string;
  className?: string;
}

/**
 * One of the pictures of Klasso (design-system/klasso/MASTER.md § 9), on a light background
 * only. Its room is kept before it arrives, so the page does not jump; it is fetched when it
 * comes near the screen, and it is never turned over in Arabic.
 */
export function Illustration({ name, size, alt = '', className }: IllustrationProps) {
  const file = `${FOLDER}/${name}`;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the file is already at the two sizes screens ask for
    <img
      src={`${file}.webp`}
      srcSet={`${file}.webp 1x, ${file}@2x.webp 2x`}
      width={size}
      height={Math.round(size / ratioOf(name))}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn('h-auto max-w-full', className)}
    />
  );
}
