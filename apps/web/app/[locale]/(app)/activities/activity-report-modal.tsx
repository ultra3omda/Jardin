'use client';

import { zodResolver } from '@hookform/resolvers/zod';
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
import { useToast } from '@/lib/ui/use-toast';
import {
  activityReportSchema,
  reportValues,
  type ActivityReportValues,
} from '@/lib/validation/activity-reports.schemas';
import { ReportPhotosField } from './report-photos-field';
import { useReportDownload } from './report-reader';

const TEXTAREA_CLASS =
  'flex min-h-[120px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50';

interface Props {
  activity: Activity;
  onClose: () => void;
}

/** Editor for an activity's report (compte rendu) + PDF download. */
export function ActivityReportModal({ activity, onClose }: Props) {
  const { data, isLoading, refetch } = useActivityReport(activity.id);

  return (
    <CrudModal
      open
      title={`Rapport : ${activity.name}`}
      onClose={onClose}
      // What was typed is not lost to a press around the panel.
      dismissible={data === undefined}
    >
      {isLoading ? (
        <p role="status" className="py-8 text-center text-sm text-muted-foreground">
          Chargement du rapport…
        </p>
      ) : data === undefined ? (
        // An empty form would replace the report that could not be read.
        <ErrorRetry message="Impossible de charger le rapport." onRetry={refetch} />
      ) : (
        <ReportForm activity={activity} report={data} onClose={onClose} />
      )}
    </CrudModal>
  );
}

function ReportForm({ activity, report, onClose }: Props & { report: ActivityReport | null }) {
  const toast = useToast();
  const [isSending, setSending] = useState(false);
  const saving = useUpsertActivityReport(activity.id);
  const form = useForm<ActivityReportValues>({
    resolver: zodResolver(activityReportSchema),
    values: reportValues(report),
    // The report may have been read again since it was opened: what is typed stays.
    resetOptions: { keepDirtyValues: true },
  });
  // Read so that the form keeps track of it.
  const { dirtyFields: _typed } = form.formState;

  function save(values: ActivityReportValues) {
    saving.mutate(values, {
      onSuccess: () => {
        toast.success('Rapport enregistré.');
        onClose();
      },
    });
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(save)} className="space-y-4">
        {report && <PrintedReport activity={activity} />}
        {activity.participantCount === 0 && (
          <p className="rounded-lg border border-ambre-200 bg-ambre-50 p-3 text-sm text-navy-900">
            Aucun élève n&apos;est inscrit à cette activité : aucun parent ne lira ce rapport.
            Ajoutez les participants pour le partager.
          </p>
        )}
        <FormField
          control={form.control}
          name="title"
          render={({ field }) => (
            <FormItem required>
              <FormLabel>Titre</FormLabel>
              <FormControl>
                <Input placeholder="Sortie au musée" {...field} />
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
              <FormLabel>Résumé</FormLabel>
              <FormControl>
                <textarea
                  className={TEXTAREA_CLASS}
                  placeholder="Déroulé de l'activité, temps forts, observations…"
                  {...field}
                />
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
                Visible par les parents des participants
              </label>
              <FormMessage />
            </FormItem>
          )}
        />
        <NotSaved what="Le rapport n'est pas enregistré." error={saving.error} />
        <ModalActions>
          <Button type="button" variant="outline" onClick={onClose} disabled={saving.isPending}>
            Fermer
          </Button>
          <Button type="submit" disabled={saving.isPending || isSending}>
            {saving.isPending ? 'Enregistrement…' : 'Enregistrer'}
          </Button>
        </ModalActions>
      </form>
    </Form>
  );
}

function PrintedReport({ activity }: { activity: Activity }) {
  const download = useReportDownload(activity);
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-ambre-200 bg-ambre-50 p-3">
        <p className="text-xs text-muted-foreground">Le PDF reprend la version enregistrée.</p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => download.mutate()}
          disabled={download.isPending}
        >
          {download.isPending ? 'Préparation…' : 'Télécharger le PDF'}
        </Button>
      </div>
      <NotSaved what="Le PDF n'est pas téléchargé." error={download.error} />
    </div>
  );
}
