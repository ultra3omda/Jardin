import { Notice } from '@/components/ui/notice';
import { mayBeRecorded } from '@/lib/api/money-write';

interface MoneyRefusalProps {
  /** Said when the school refused: "Le paiement n'est pas enregistré." Its reason follows. */
  what: string;
  /** Said when no answer came: it may be done all the same, and where to look before trying again. */
  maybe: string;
  error: Error | null;
}

/** Why something about money is not recorded, or that nobody knows whether it is. */
export function MoneyRefusal({ what, maybe, error }: MoneyRefusalProps) {
  if (!error) return null;
  return <Notice tone="error" text={mayBeRecorded(error) ? maybe : `${what} ${error.message}`} />;
}
