import { canBeShown } from '@/lib/api/classroom';

/** Opens the file that goes with a homework, when its address is the one of a file on the web. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  if (!address || !canBeShown(address)) return null;
  return (
    <a
      href={address}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block rounded text-sm font-medium text-navy-700 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-sky-300"
    >
      Ouvrir la pièce jointe
    </a>
  );
}
