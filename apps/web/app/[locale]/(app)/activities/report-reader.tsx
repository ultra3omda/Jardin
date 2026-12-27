'use client';

import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import { WrittenText } from '@/components/ui/written-text';
import type { Activity, WrittenReport } from '@/lib/api/activities';
import { downloadActivityReportPdf } from '@/lib/api/activity-reports';
import { canBeShown } from '@/lib/api/classroom';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { useFormats } from '@/lib/i18n/use-formats';
import { useScheduleOf } from './activity-card';

/** Saves the PDF of a report; `error` says why it could not. */
export function useReportDownload(activity: Activity) {
  const t = useTranslations('activities');
  const token = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: () =>
      downloadActivityReportPdf(
        requireToken(token),
        activity.id,
        `${t('report')} - ${activity.name}`,
      ),
  });
}

export interface ReportReaderProps {
  activity: Activity;
  report: WrittenReport;
  onClose: () => void;
}

/** What a parent reads after an activity. All of it came with the list. */
export function ReportReader({ activity, report, onClose }: ReportReaderProps) {
  const tCommon = useTranslations('common');
  const { list } = useFormats();
  const schedule = useScheduleOf(activity);
  const download = useReportDownload(activity);

  return (
    <Modal
      open
      size="lg"
      title={report.title}
      description={schedule ? list([activity.name, schedule]) : activity.name}
      onClose={onClose}
    >
      <div className="space-y-4">
        <WrittenText className="text-base leading-6 text-foreground">{report.summary}</WrittenText>
        <Photos activityName={activity.name} urls={report.photoUrls.filter(canBeShown)} />
        <NotSaved what={tCommon('pdfNotDownloaded')} error={download.error} />
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose}>
          {tCommon('close')}
        </Button>
        <Button type="button" disabled={download.isPending} onClick={() => download.mutate()}>
          {tCommon(download.isPending ? 'preparing' : 'downloadPdf')}
        </Button>
      </ModalActions>
    </Modal>
  );
}

function Photos({ activityName, urls }: { activityName: string; urls: string[] }) {
  const t = useTranslations('activities');
  if (urls.length === 0) return null;
  return (
    <ul className="grid gap-2 sm:grid-cols-2">
      {urls.map((url, index) => (
        <li key={url}>
          {/* The full picture opens on its own, where it can be enlarged and kept. */}
          <a
            href={url}
            target="_blank"
            rel="noreferrer"
            className="block overflow-hidden rounded-lg border border-hairline ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
            <img
              src={url}
              alt={t('photoOf', { name: activityName, number: index + 1, total: urls.length })}
              loading="lazy"
              className="aspect-[4/3] w-full bg-sunken object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}
