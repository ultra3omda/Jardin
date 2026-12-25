import { Text, View } from 'react-native';

import { Choice, colors, radius } from '@klasso/ui-mobile';

interface SegmentedTabsProps<T extends string> {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Switches between the parts of a list. */
export function SegmentedTabs<T extends string>({ tabs, value, onChange }: SegmentedTabsProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: colors.paper[100],
        borderRadius: radius.md,
        padding: 4,
      }}
    >
      {tabs.map((tab) => {
        const isActive = tab.value === value;
        return (
          <Choice
            key={tab.value}
            role="tab"
            isChosen={isActive}
            onPress={() => onChange(tab.value)}
            style={{
              flex: 1,
              paddingVertical: 8,
              borderRadius: radius.sm,
              backgroundColor: isActive ? colors.surface : 'transparent',
              alignItems: 'center',
            }}
          >
            <Text
              style={{
                fontSize: 13,
                fontWeight: '600',
                color: isActive ? colors.ink[900] : colors.ink[500],
              }}
            >
              {tab.label}
            </Text>
          </Choice>
        );
      })}
    </View>
  );
}
