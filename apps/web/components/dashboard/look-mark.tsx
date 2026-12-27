import { PictoArch } from '@/components/pictos/arch';
import type { Look } from '@/lib/dashboard/figure-looks';

/** The sign of a subject in its door. The words beside it say the same: it is for the eyes. */
export function LookMark({ look: { picto, tint } }: { look: Look }) {
  return <PictoArch picto={picto} tint={tint} />;
}
