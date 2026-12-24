'use client';

import { useMutation } from '@tanstack/react-query';

import { NotSaved } from '@/components/crud/not-saved';
import { Button } from '@/components/ui/button';
import { Modal, ModalActions } from '@/components/ui/modal';
import type { Activity, WrittenReport } from '@/lib/api/activities';
import { downloadActivityReportPdf } from '@/lib/api/activity-reports';
import { canBeShown, useSchoolTimeZone } from '@/lib/api/classroom';
import { requireToken } from '@/lib/auth/require-token';
import { useAuthStore } from '@/lib/auth/use-auth-store';
import { formatSchedule } from './activity-card';

/** Saves the PDF of a report; `error` says why it could not. */
export function useReportDownload(activity: Activity) {
  const token = useAuthStore((s) => s.accessToken);
  return useMutation({
    mutationFn: () => downloadActivityReportPdf(requireToken(token), activity),
  });
}

export interface ReportReaderProps {
  activity: Activity;
  report: WrittenReport;
  onClose: () => void;
}

/** What a parent reads after an activity. All of it came with the list. */
export function ReportReader({ activity, report, onClose }: ReportReaderProps) {
  const schedule = formatSchedule(activity, useSchoolTimeZone());
  const download = useReportDownload(activity);

  return (
    <Modal
      open
      size="lg"
      title={report.title}
      description={schedule ? `${activity.name}, ${schedule}` : activity.name}
      onClose={onClose}
    >
      <div className="space-y-4">
        <p className="whitespace-pre-line break-words text-sm text-ink-700">{report.summary}</p>
        <Photos activityName={activity.name} urls={report.photoUrls.filter(canBeShown)} />
        <NotSaved what="Le PDF n'est pas téléchargé." error={download.error} />
      </div>
      <ModalActions>
        <Button type="button" variant="outline" onClick={onClose}>
          Fermer
        </Button>
        <Button type="button" disabled={download.isPending} onClick={() => download.mutate()}>
          {download.isPending ? 'Préparation…' : 'Télécharger le PDF'}
        </Button>
      </ModalActions>
    </Modal>
  );
}

function Photos({ activityName, urls }: { activityName: string; urls: string[] }) {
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
            className="block overflow-hidden rounded-lg"
          >
            {/* eslint-disable-next-line @next/next/no-img-element -- the size of the picture is not known */}
            <img
              src={url}
              alt={`${activityName}, photo ${index + 1} sur ${urls.length}`}
              loading="lazy"
              className="aspect-[4/3] w-full bg-paper-100 object-cover"
            />
          </a>
        </li>
      ))}
    </ul>
  );
}
