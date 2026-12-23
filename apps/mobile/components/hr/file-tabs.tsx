import { useLocalSearchParams } from 'expo-router';
import { useState, type ComponentType } from 'react';
import { View } from 'react-native';

import { colors } from '@klasso/ui-mobile';
import { SegmentedTabs } from '@/components/lists/segmented-tabs';

interface FilePart {
  value: string;
  label: string;
  Content: ComponentType;
}

/** The parts of a staff file, one at a time. The address may say which comes first: `?tab=`. */
export function FileTabs({ parts }: { parts: readonly [FilePart, ...FilePart[]] }) {
  const { tab } = useLocalSearchParams<{ tab?: string }>();
  const [wanted, setWanted] = useState(tab);
  const { value, Content } = parts.find((part) => part.value === wanted) ?? parts[0];
  return (
    <View style={{ flex: 1, backgroundColor: colors.paper[50] }}>
      <View style={{ margin: 16, marginBottom: 0 }}>
        <SegmentedTabs tabs={parts} value={value} onChange={setWanted} />
      </View>
      <Content />
    </View>
  );
}
