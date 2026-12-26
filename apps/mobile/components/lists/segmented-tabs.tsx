import { RADIUS_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Choice, Text, semantic } from '@klasso/ui-mobile';

interface SegmentedTabsProps<T extends string> {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

/** Around the tabs, inside their track. */
const INSIDE = 4;
/** With the track around it and what a finger overflows, a tab has the room it needs. */
const TAB_HEIGHT = 40;
const FINGER = { top: INSIDE, bottom: INSIDE };

/** Switches between the parts of a list. */
export function SegmentedTabs<T extends string>({ tabs, value, onChange }: SegmentedTabsProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: semantic.sunken,
        borderRadius: RADIUS_PX.control,
        padding: INSIDE,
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
            hitSlop={FINGER}
            style={{
              flex: 1,
              minHeight: TAB_HEIGHT,
              paddingVertical: 8,
              paddingHorizontal: 8,
              borderRadius: RADIUS_PX.mark,
              backgroundColor: isActive ? semantic.card : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              variant="hintStrong"
              tone={isActive ? 'default' : 'muted'}
              style={{ textAlign: 'center' }}
            >
              {tab.label}
            </Text>
          </Choice>
        );
      })}
    </View>
  );
}
