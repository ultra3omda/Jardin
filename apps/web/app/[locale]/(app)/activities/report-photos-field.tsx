'use client';

import { useTranslations } from 'next-intl';

import { MediaField } from '@/components/crud/media-field';
import { uploadReportPhoto } from '@/lib/api/activity-reports';
import { MAX_REPORT_PHOTOS } from '@/lib/validation/activity-reports.schemas';

export interface ReportPhotosFieldProps {
  activityId: string;
  photoUrls: string[];
  /** Receives how the photos change: several are sent one after the other. */
  onChange: (change: (photoUrls: string[]) => string[]) => void;
  /** Tells the form to wait: saved meanwhile, the report would go without its photos. */
  onSending: (isSending: boolean) => void;
}

export function ReportPhotosField({
  activityId,
  photoUrls,
  onChange,
  onSending,
}: ReportPhotosFieldProps) {
  const t = useTranslations('activities');
  return (
    <MediaField
      label={t('photos')}
      addLabel={t('addPhotos')}
      accept="image/png,image/jpeg,image/webp"
      max={MAX_REPORT_PHOTOS}
      media={photoUrls.map((url) => ({ kind: 'PHOTO', url }))}
      send={async (token, file) => ({
        kind: 'PHOTO',
        url: await uploadReportPhoto(token, activityId, file),
      })}
      onAdd={({ url }) => onChange((sent) => [...sent, url])}
      onRemove={({ url }) => onChange((sent) => sent.filter((other) => other !== url))}
      onSending={onSending}
    />
  );
}
