import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { View } from 'react-native';

import { Choice, Text, semantic } from '@klasso/ui-mobile';

interface SegmentedTabsProps<T extends string> {
  tabs: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
}

const TRACK_PADDING = 4;

/** Switches between the parts of a list: the chosen part is a card on the sunken track. */
export function SegmentedTabs<T extends string>({ tabs, value, onChange }: SegmentedTabsProps<T>) {
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: 'row',
        backgroundColor: semantic.sunken,
        borderRadius: RADIUS_PX.control,
        padding: TRACK_PADDING,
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
              minHeight: TOUCH_TARGET_PX.mobile - 2 * TRACK_PADDING,
              paddingVertical: 8,
              paddingHorizontal: 8,
              borderRadius: RADIUS_PX.mark,
              backgroundColor: isActive ? semantic.card : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Text
              variant={isActive ? 'hintStrong' : 'hint'}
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
