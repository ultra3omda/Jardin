import { useTranslation } from 'react-i18next';

import { colors } from '@klasso/ui-mobile';
import { WrittenText } from '@/components/ui/written-text';

/** What somebody wrote about an entry, under it: « Motif : mariage de ma sœur ». */
export function Remark({ label, text }: { label: string; text: string | null }) {
  const { t } = useTranslation();
  if (!text) return null;
  return (
    <WrittenText style={{ fontSize: 13, lineHeight: 19, color: colors.ink[700] }}>
      {t('common.labelled', { label, value: text })}
    </WrittenText>
  );
}
