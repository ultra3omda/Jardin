import { View } from 'react-native';

import { Card, ICON_SIZE, Icon, Text, type IconName } from '@klasso/ui-mobile';
import { useOpenScreen } from '@/lib/open-screen';

interface WayInProps {
  icon: IconName;
  title: string;
  /** What there is behind it, on two lines at most. */
  detail: string;
  route: string;
}

/** The row of the first screen that leads to a whole part of the app. */
export function WayIn({ icon, title, detail, route }: WayInProps) {
  const openScreen = useOpenScreen();
  return (
    <Card
      onPress={() => openScreen(route)}
      accessibilityLabel={title}
      style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 32 }}
    >
      <Icon name={icon} size={ICON_SIZE.button} tone="action" />
      <View style={{ flex: 1 }}>
        <Text variant="cardTitle">{title}</Text>
        <Text variant="hint" tone="muted" numberOfLines={2}>
          {detail}
        </Text>
      </View>
      <Icon name="forward" tone="muted" />
    </Card>
  );
}
