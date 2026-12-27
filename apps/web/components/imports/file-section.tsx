'use client';

import { useMutation } from '@tanstack/react-query';
import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { FileButton } from '@/components/students/file-button';
import { Button } from '@/components/ui/button';
import { Surface } from '@/components/ui/card';
import { Illustration } from '@/components/ui/illustration';
import { importModel, type ModelFormat } from '@/lib/api/imports';
import { useErrorMessage } from '@/lib/api/use-error-message';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { saveFile } from '@/lib/ui/save-file';
import { useToast } from '@/lib/ui/use-toast';

import type { FileImport } from './use-file-import';

/** Width of the picture beside the card, in pixels. */
const PICTURE_WIDTH = 120;
const ACCEPTED =
  '.csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const MODELS = [
  { format: 'xlsx', name: 'model.excel' },
  { format: 'csv', name: 'model.csv' },
] as const;

interface Props {
  /** The list the file is for. Its models are saved under its name. */
  list: { id: string; name: string };
  state: FileImport<unknown>;
  /** What the file has to hold. */
  children: ReactNode;
}

/** Where a file is chosen, and where the models to fill in are. */
export function FileSection({ list, state, children }: Props) {
  const t = useTranslations('imports');
  const errorText = useErrorMessage();
  const model = useModel(list);
  const { file, report, error, isSending, isImporting, choose } = state;
  return (
    <Surface asChild className="flex items-start gap-6">
      <section>
        <div className="min-w-0 flex-1 space-y-4">
          {children}
          <p className="text-sm text-muted-foreground">{t('arabicNames')}</p>
          <div className="flex flex-wrap items-center gap-3">
            {/* The button the screen waits for, until a file is read: the report then has its own. */}
            <FileButton
              accept={ACCEPTED}
              onChoose={choose}
              disabled={isImporting}
              look={report ? 'outline' : 'main'}
            >
              {t('choose')}
            </FileButton>
            {MODELS.map(({ format, name }) => (
              <Button
                key={format}
                type="button"
                variant="ghost"
                disabled={model.isPending}
                onClick={() => model.mutate(format)}
              >
                {t(name)}
              </Button>
            ))}
          </div>
          {file && !report && isSending && (
            <p className="text-sm text-muted-foreground" role="status">
              {t('reading', { file: file.name })}
            </p>
          )}
          {error && (
            <p className="text-sm text-negative" role="alert">
              {errorText(error)}
            </p>
          )}
        </div>
        <Illustration
          name="aucun-import"
          width={PICTURE_WIDTH}
          className="hidden shrink-0 sm:block"
        />
      </section>
    </Surface>
  );
}

function useModel({ id, name }: Props['list']) {
  const t = useTranslations('imports.model');
  const locale = useLocale();
  const errorText = useErrorMessage();
  const toast = useToast();
  const accessToken = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: (format: ModelFormat) => importModel(requireToken(accessToken), id, format, locale),
    onSuccess: (content, format) => saveFile(content, `${t('file', { list: name })}.${format}`),
    onError: (error) => toast.error(errorText(error)),
  });
}
