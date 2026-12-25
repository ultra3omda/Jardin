'use client';

import { useTranslations } from 'next-intl';

import { Button, type ButtonProps } from '@/components/ui/button';
import { useDownloadPdf } from '@/lib/api/bulletins';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { useToast } from '@/lib/ui/use-toast';

interface Props extends Pick<ButtonProps, 'variant' | 'size' | 'aria-label'> {
  /** Where the API makes the document. */
  path: string;
  /** Name of the saved file, without its extension. */
  name: string;
  label: string;
  /** Said when the file does not come, before the reason. */
  notDownloaded: string;
}

/** Saves a document of the API as a PDF. */
export function DownloadPdf({ path, name, label, notDownloaded, ...button }: Props) {
  const t = useTranslations('common');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const download = useDownloadPdf();
  return (
    <Button
      type="button"
      {...button}
      disabled={download.isPending}
      onClick={() =>
        download.mutate(
          { path, name },
          { onError: (error) => toast.error(`${notDownloaded} ${errorMessage(error)}`) },
        )
      }
    >
      {download.isPending ? t('preparing') : label}
    </Button>
  );
}
