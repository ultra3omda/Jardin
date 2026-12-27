import { PictoArch } from '@/components/pictos/arch';

import { colourOf } from './subject-colours';

/**
 * The sign of a class, on the tint of its level: the classes of one level are seen together. The
 * level stands beside it in words.
 */
export function ClassSign({ level }: { level: string }) {
  return <PictoArch picto="school" tint={colourOf(level)} />;
}
