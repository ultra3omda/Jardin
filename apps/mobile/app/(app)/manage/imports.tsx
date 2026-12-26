import { useIsFocused, usePreventRemove } from '@react-navigation/native';
import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';

import { EmptyState, ErrorState, Skeleton, Text, semantic } from '@klasso/ui-mobile';
import { FileCard } from '@/components/imports/file-card';
import { LineRemark, linesOf } from '@/components/imports/line-remark';
import { AccountRow, PasswordsCard } from '@/components/imports/new-accounts';
import { ReportCard } from '@/components/imports/report-card';
import { useFileImport } from '@/components/imports/use-file-import';
import { canSendFiles, useImportLists, type ImportList } from '@/lib/api/imports';
import { SPOTS } from '@/lib/illustrations';

/** Room for the card that is on its way. */
const LOADING_HEIGHT = 280;

export default function ManageImportsScreen() {
  const { t } = useTranslation();
  const { data, error, refetch } = useImportLists();

  if (!canSendFiles()) {
    return (
      <EmptyState
        picture={SPOTS['aucun-import']}
        title={t('imports.onComputer.title')}
        description={t('imports.onComputer.text')}
      />
    );
  }
  if (error) return <ErrorState message={error.message} onRetry={() => void refetch()} />;
  if (!data) {
    return (
      <View
        accessibilityRole="progressbar"
        accessibilityLabel={t('common.loading')}
        style={{ padding: 16 }}
      >
        <Skeleton height={LOADING_HEIGHT} shape="block" />
      </View>
    );
  }
  const [first] = data;
  if (!first) return <EmptyState icon="cloud-upload-outline" title={t('imports.none')} />;
  return <ImportForm lists={data} first={first} />;
}

/** One card or one line of the page: a file of two thousand lines is not drawn all at once. */
interface Block {
  key: string;
  shown: ReactElement;
}

function ImportForm({ lists, first }: { lists: ImportList[]; first: ImportList }) {
  const { t } = useTranslation();
  const [listId, setListId] = useState(first.id);
  const list = lists.find(({ id }) => id === listId) ?? first;
  const state = useFileImport(list.id);
  const { report, isImporting, confirm, forget } = state;
  const accounts = report?.accounts ?? [];
  const isFocused = useIsFocused();
  // Behind another page, this one stays: the passwords are shown only once.
  usePreventRemove(!isFocused && (isImporting || accounts.length > 0), () => undefined);

  const chooseList = (id: string) => {
    setListId(id);
    // The file was only checked for the other list.
    forget();
  };
  const blocks: Block[] = [
    {
      key: 'intro',
      shown: <Text variant="hint">{t('imports.intro')}</Text>,
    },
    {
      key: 'file',
      shown: <FileCard lists={lists} list={list} onChooseList={chooseList} state={state} />,
    },
  ];
  if (report) {
    blocks.push({
      key: 'report',
      shown: <ReportCard report={report} isImporting={isImporting} onImport={confirm} />,
    });
  }
  if (accounts.length > 0) {
    blocks.push({
      key: 'passwords',
      shown: <PasswordsCard accounts={accounts} listName={list.label} />,
    });
  }
  blocks.push(
    ...accounts.map((account) => ({
      key: account.email,
      shown: <AccountRow account={account} />,
    })),
    ...(report ? linesOf(report) : []).map((line) => ({
      key: `${line.verdict} ${line.row} ${line.message}`,
      shown: <LineRemark line={line} />,
    })),
  );

  return (
    <FlatList
      data={blocks}
      keyExtractor={({ key }) => key}
      renderItem={({ item }) => item.shown}
      style={{ flex: 1, backgroundColor: semantic.page }}
      contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 32 }}
    />
  );
}
