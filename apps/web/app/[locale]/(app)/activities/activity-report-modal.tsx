'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import { CrudModal } from '@/components/crud/crud-modal';
import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { ErrorRetry } from '@/components/ui/error-retry';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { ModalActions } from '@/components/ui/modal';
import type { Activity } from '@/lib/api/activities';
import {
  useActivityReport,
  useUpsertActivityReport,
  type ActivityReport,
} from '@/lib/api/activity-reports';
import { useSchoolTexts } from '@/lib/i18n/use-school-texts';
import { useToast } from '@/lib/ui/use-toast';
import {
  activityReportSchema,
  reportValues,
  type ActivityReportValues,
} from '@/lib/validation/activity-reports.schemas';
import { useSchemaResolver } from '@/lib/validation/use-schema-resolver';
import { ReportPhotosField } from './report-photos-field';
import { useReportDownload } from './report-reader';

const TEXTAREA_CLASS =
  'flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

interface Props {
  activity: Activity;
  onClose: () => void;
}

/** Writes what an activity was like, and gives its PDF. */
export function ActivityReportModal({ activity, onClose }: Props) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const { data, isLoading, refetch } = useActivityReport(activity.id);
  const saving = useUpsertActivityReport(activity.id);

  return (
    <CrudModal
      open
      title={tCommon('labelled', { label: t('report'), value: activity.name })}
      onClose={onClose}
      // What was typed is not lost to a press around the panel.
      dismissible={data === undefined}
      isBusy={saving.isPending}
    >
      {isLoading ? (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          {t('loadingReport')}
        </p>
      ) : data === undefined ? (
        // An empty form would replace the report that could not be read.
        <ErrorRetry message={t('reportNotLoaded')} onRetry={refetch} />
      ) : (
        <ReportForm activity={activity} report={data} saving={saving} onClose={onClose} />
      )}
    </CrudModal>
  );
}

interface ReportFormProps extends Props {
  report: ActivityReport | null;
  /** Owned by the window, which stays open until it is answered. */
  saving: ReturnType<typeof useUpsertActivityReport>;
}

function ReportForm({ activity, report, saving, onClose }: ReportFormProps) {
  const t = useSchoolTexts('activities');
  const tCommon = useTranslations('common');
  const tField = useTranslations('fields');
  const toast = useToast();
  const [isSending, setSending] = useState(false);
  const form = useForm<ActivityReportValues>({
    resolver: useSchemaResolver(activityReportSchema),
    values: reportValues(report),
    // The report may have been read again since it was opened: what is typed stays.
    resetOptions: { keepDirtyValues: true },
  });
  // Read so that the form keeps track of it.
  const { dirtyFields: _typed } = form.formState;

  function save(values: ActivityReportValues) {
    saving.mutate(values, {
      onSuccess: () => {
        toast.success(t('reportSaved'));
        onClose();
      },
    });
  }

  return (
    <Form {...form}>
      <form noValidate onSubmit={form.handleSubmit(save)} className="space-y-4">
        {report && <PrintedReport activity={activity} />}
        {activity.participantCount === 0 && (
          <p className="rounded-lg border border-ambre-200 bg-ambre-50 p-3 text-sm text-navy-900">
            {t('nobodyReads')}
          </p>
        )}
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{tField('title')}</FormLabel>
              <FormControl>
                <Input placeholder={t('reportExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <FormField
          control={form.control}
          name="summary"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>{t('summary')}</FormLabel>
              <FormControl>
                <textarea className={TEXTAREA_CLASS} placeholder={t('summaryExample')} {...field} />
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <ReportPhotosField
          activityId={activity.id}
          photoUrls={form.watch('photoUrls')}
          onChange={(change) =>
            form.setValue('photoUrls', change(form.getValues('photoUrls')), { shouldDirty: true })
          }
          onSending={setSending}
        />
        <FormField
          control={form.control}
          name="visibleToParent"
          render={({ field }) => (
            <FormItem>
              <label className="flex items-center gap-2 text-sm text-navy-900">
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-input"
                  checked={field.value}
                  onChange={(e) => field.onChange(e.target.checked)}
                />
                {t('visible')}
              </label>
              <FormMessage />
            </FormItem>
          )}
        />
        <NotSaved what={t('reportNotSaved')} error={saving.error} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
            {tCommon('close')}
          </Button>
          <Button type="submit" disabled={saving.isPending || isSending}>
            {tCommon(saving.isPending ? 'saving' : 'save')}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

function PrintedReport({ activity }: { activity: Activity }) {
  const t = useTranslations('activities');
  const tCommon = useTranslations('common');
  const download = useReportDownload(activity);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ambre-200 bg-ambre-50 p-3">
        <p className="text-xs text-muted-foreground">{t('pdfHint')}</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => download.mutate()}
          disabled={download.isPending}
        >
          {tCommon(download.isPending ? 'preparing' : 'downloadPdf')}
        </Button>
      </div>
      <NotSaved what={tCommon('pdfNotDownloaded')} error={download.error} />
    </div>
  );
}
