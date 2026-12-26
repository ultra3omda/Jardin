import { useTranslation } from 'react-i18next';

import { Written } from '@/components/ui/written';

/** What somebody wrote about an entry, under it: « Motif : mariage de ma sœur ». */
export function Remark({ label, text }: { label: string; text: string | null }) {
  const { t } = useTranslation();
  if (!text) return null;
  return (
    <Written variant="hint" tone="muted">
      {t('common.labelled', { label, value: text })}
    </Written>
  );
}
