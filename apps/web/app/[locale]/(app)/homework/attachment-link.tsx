import { Paperclip } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { canBeShown } from '@/lib/api/classroom';

/** Opens the file that goes with a homework, when its address is the one of a file on the web. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  const t = useTranslations('homework');
  if (!address || !canBeShown(address)) return null;
  return (
    <a
      href={address}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex w-fit items-center gap-1.5 rounded-md border px-3 py-1.5 text-sm font-medium text-navy-900 hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Paperclip className="h-3.5 w-3.5" aria-hidden />
      {t('openAttachment')}
    </a>
  );
}
