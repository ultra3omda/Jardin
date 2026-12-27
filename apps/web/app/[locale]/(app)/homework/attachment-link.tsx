import { Paperclip } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/components/ui/button';
import { canBeShown } from '@/lib/api/classroom';

/** Opens the file that goes with a homework, when its address is the one of a file on the web. */
export function AttachmentLink({ address }: { address: string | null | undefined }) {
  const t = useTranslations('homework');
  if (!address || !canBeShown(address)) return null;
  return (
    <Button asChild variant="outline" size="sm" className="w-fit">
      <a href={address} target="_blank" rel="noopener noreferrer">
        <Paperclip className="h-4 w-4" aria-hidden="true" />
        {t('openAttachment')}
      </a>
    </Button>
  );
}
