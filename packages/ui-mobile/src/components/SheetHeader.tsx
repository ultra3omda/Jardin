// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import { View, type ViewStyle } from 'react-native';
import { useUiTexts } from '../texts';
import { semantic } from '../tokens/colors';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

interface SheetHeaderProps {
  title: string;
  onClose: () => void;
  /** Nothing closes the sheet for now. */
  isBusy?: boolean;
}

const ROW: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  // The room of a finger around the cross goes into the margin: the cross stands above the fields.
  paddingStart: 16,
  paddingEnd: 4,
  paddingVertical: 4,
  borderBottomWidth: 1,
  borderBottomColor: semantic.hairline,
};

const CROSS: ViewStyle = {
  alignItems: 'center',
  justifyContent: 'center',
  borderRadius: RADIUS_PX.pill,
};

/** What a sheet is about, and its cross. */
export function SheetHeader({ title, onClose, isBusy = false }: SheetHeaderProps) {
  const { close } = useUiTexts();
  return (
    <View style={ROW}>
      <Text variant="section" style={{ flex: 1 }}>
        {title}
      </Text>
      <Tap
        onPress={onClose}
        disabled={isBusy}
        accessibilityLabel={close}
        tint="sunken"
        style={CROSS}
      >
        <Icon name="close" size={24} color={isBusy ? semantic.textDisabled : semantic.textMuted} />
      </Tap>
    </View>
  );
}
