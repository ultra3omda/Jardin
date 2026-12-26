import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Card,
  EmptyState,
  ErrorState,
  Icon,
  Skeleton,
  Tap,
  Text,
  semantic,
  useDelayedFlag,
} from '@klasso/ui-mobile';
import { Portrait } from '@/components/dashboard/child-choice';
import { SectionHeading } from '@/components/ui/section-heading';
import { useMyChildren, type MyChild } from '@/lib/api/parent';
import { listOf } from '@/lib/i18n/punctuation';
import { useOpenScreen } from '@/lib/open-screen';
import { useRefreshControl } from '@/lib/use-refresh-control';

/** A parent presses a line with a thumb (MASTER.md § 3). */
const ROW_HEIGHT = 64;
const PORTRAIT = 44;

/** « Mon enfant »: the children of a parent, each line opening the file of the child. */
export function MyChildrenScreen() {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { data: children, isLoading, refetch } = useMyChildren();
  const refreshControl = useRefreshControl(refetch);

  return (
    <FlatList
      style={{ flex: 1, backgroundColor: semantic.page }}
      data={children}
      keyExtractor={(child) => child.id}
      refreshControl={refreshControl}
      contentContainerStyle={{ padding: 16, paddingTop: insets.top + 16, paddingBottom: 32 }}
      ItemSeparatorComponent={Between}
      ListHeaderComponent={<SectionHeading section="students" title={t('shell.tabs.child')} />}
      ListEmptyComponent={
        isLoading ? (
          <Waiting />
        ) : !children ? (
          <ErrorState message={t('children.notLoaded')} onRetry={() => void refetch()} />
        ) : (
          <NoChild />
        )
      }
      renderItem={({ item }) => <ChildRow child={item} />}
    />
  );
}

const Between = () => <View style={{ height: 16 }} />;

/** The shape of the lines to come. Nothing for a wait too short to be seen. */
function Waiting() {
  const { t } = useTranslation();
  const isShown = useDelayedFlag(true);
  if (!isShown) return null;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('common.loading')}
      style={{ gap: 16 }}
    >
      <Skeleton height={ROW_HEIGHT + 32} shape="block" />
      <Skeleton height={ROW_HEIGHT + 32} shape="block" />
    </View>
  );
}

/** Only the school links a child to an account: the way to write to it is the button that helps. */
function NoChild() {
  const { t } = useTranslation();
  const openScreen = useOpenScreen();
  return (
    <EmptyState
      icon="happy-outline"
      title={t('children.none')}
      description={t('children.noneText')}
      actionLabel={t('children.writeToSchool')}
      onAction={() => openScreen('/(app)/messages/new')}
    />
  );
}

/**
 * A child, « Prénom Nom », which opens their file. The link gives its press to the element it
 * holds, which has to answer to touches on a phone.
 */
function ChildRow({ child }: { child: MyChild }) {
  const { t } = useTranslation();
  const { id, firstName, lastName } = child;
  const name = `${firstName} ${lastName}`;
  const className = child.className ?? t('children.noClass');
  return (
    <Card style={{ paddingVertical: 0 }}>
      <Link href={{ pathname: '/(app)/students/[id]', params: { id } }} asChild>
        <Tap
          accessibilityRole="link"
          accessibilityLabel={listOf([name, className])}
          style={{
            minHeight: ROW_HEIGHT,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 16,
          }}
        >
          <Portrait pupil={child} size={PORTRAIT} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text variant="cardTitle">{name}</Text>
            <Text variant="hint" tone="muted" numberOfLines={1}>
              {className}
            </Text>
          </View>
          <Icon name="forward" tone="muted" />
        </Tap>
      </Link>
    </Card>
  );
}
