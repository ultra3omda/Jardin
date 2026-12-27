import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Text } from '@klasso/ui-mobile';
import type { ImportResult } from '@/lib/api/imports';
import { listOf } from '@/lib/i18n/punctuation';

interface ReportCardProps {
  report: ImportResult;
  isImporting: boolean;
  onImport: () => void;
}

/** What becomes of the file as a whole, and the button that makes it so. */
export function ReportCard({ report, isImporting, onImport }: ReportCardProps) {
  const { t } = useTranslation();
  const { dryRun, errors, toImport, imported, ignoredColumns } = report;
  const isDone = !dryRun && errors.length === 0;
  const canImport = dryRun && errors.length === 0 && toImport > 0;
  return (
    <Card>
      <View accessibilityLiveRegion="polite">
        <Text variant="section" accessibilityRole="header">
          {isDone ? t('imports.done', { count: imported }) : listOf(whatIsInIt(report, t))}
        </Text>
        {isDone ? null : <Line>{adviceOn(report, t)}</Line>}
      </View>
      {ignoredColumns.length > 0 ? (
        <Line>{t('imports.ignored', { columns: listOf(ignoredColumns) })}</Line>
      ) : null}
      {canImport ? (
        <View style={{ marginTop: 16 }}>
          <Button
            label={t('imports.confirm', { count: toImport })}
            loading={isImporting}
            onPress={onImport}
          />
        </View>
      ) : null}
    </Card>
  );
}

function Line({ children }: { children: string }) {
  return (
    <Text variant="hint" tone="muted" style={{ marginTop: 8 }}>
      {children}
    </Text>
  );
}

/** How many lines to correct, to import, and how many the school already has. */
function whatIsInIt({ errors, toImport, valid }: ImportResult, t: TFunction): string[] {
  const known = valid - toImport;
  return [
    errors.length > 0 ? t('imports.toCorrect', { count: errors.length }) : '',
    toImport > 0 ? t('imports.toImport', { count: toImport }) : '',
    known > 0 ? t('imports.known', { count: known }) : '',
  ].filter(Boolean);
}

function adviceOn({ errors, notices, toImport }: ImportResult, t: TFunction): string {
  if (errors.length > 0) return t('imports.correctFirst');
  if (toImport === 0) return t('imports.allKnown');
  return notices.length > 0 ? t('imports.checkFirst') : t('imports.nothingSaved');
}
