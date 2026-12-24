import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ComponentType } from 'react';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';

interface FilePart {
  value: string;
  label: string;
  Content: ComponentType;
}

/**
 * The parts of a staff file, one at a time. The address says which, `?tab=`: a notification can
 * then open another one although the file is already on the screen.
 */
export function FileTabs({ parts }: { parts: readonly [FilePart, ...FilePart[]] }) {
  const router = useRouter();
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const { value, Content } = parts.find((part) => part.value === tab) ?? parts[0];
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ margin: 16, marginBottom: 0 }}>
        <SegmentedTabs
          tabs={parts}
          value={value}
          onChange={(chosen) => router.setParams({ tab: chosen })}
        />
      </View>
      <Content />
    </View>
  );
}
