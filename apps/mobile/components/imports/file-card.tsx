import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

import { Button, Card, Picker, colors, fonts } from '@klasso/ui-mobile';
import { Refusal } from '@/components/ui/refusal';
import { fetchImportModel, type ImportList, type ModelFormat } from '@/lib/api/imports';
import { currentIntlLocale } from '@/lib/i18n';
import { saveFile } from '@/lib/save-file';

import type { FileImport } from './use-file-import';

interface FileCardProps {
  lists: ImportList[];
  list: ImportList;
  onChooseList: (id: string) => void;
  state: FileImport;
}

/** Which list the file is for, what it has to hold, and where it is chosen. */
export function FileCard({ lists, list, onChooseList, state }: FileCardProps) {
  const { t } = useTranslation();
  const max = list.maxRows.toLocaleString(currentIntlLocale());
  return (
    <Card>
      <Picker
        label={t('imports.list')}
        value={list.id}
        onChange={onChooseList}
        options={lists.map(({ id, label }) => ({ value: id, label }))}
        disabled={state.isImporting}
      />
      <Explanation>{t('imports.how', { max })}</Explanation>
      <Explanation>{t('imports.arabicNames')}</Explanation>
      <Button
        label={t('imports.choose')}
        variant="secondary"
        loading={state.isChecking}
        disabled={state.isImporting}
        onPress={state.choose}
      />
      <Refusal error={state.error} />
      <Models list={list} />
    </Card>
  );
}

function Explanation({ children }: { children: string }) {
  return (
    <Text
      style={{
        fontSize: 13,
        lineHeight: 19,
        fontFamily: fonts.body,
        color: colors.ink[500],
        marginBottom: 12,
      }}
    >
      {children}
    </Text>
  );
}

/** The files to fill in, with the columns of the list. */
function Models({ list }: { list: ImportList }) {
  const { t } = useTranslation();
  const download = useMutation({
    mutationFn: (format: ModelFormat) => fetchImportModel(list.id, format),
    onSuccess: (content, format) =>
      saveFile(content, `${t('imports.model.file', { list: list.label })}.${format}`),
  });
  return (
    <View style={{ marginTop: 8 }}>
      <Button
        label={t('imports.model.excel')}
        variant="ghost"
        disabled={download.isPending}
        onPress={() => download.mutate('xlsx')}
      />
      <Button
        label={t('imports.model.csv')}
        variant="ghost"
        disabled={download.isPending}
        onPress={() => download.mutate('csv')}
      />
      <Refusal error={download.error} />
    </View>
  );
}
