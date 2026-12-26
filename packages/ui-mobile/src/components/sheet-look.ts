// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX } from '@ecole-saas/shared';
import type { ViewStyle } from 'react-native';
import { semantic } from '../tokens/colors';

/** The veil over the screen, with the sheet at its bottom. */
export const VEIL: ViewStyle = {
  flex: 1,
  backgroundColor: semantic.scrim,
  justifyContent: 'flex-end',
};

/** The sheet itself. */
export const SHEET: ViewStyle = {
  // Without this, a long content goes on below the screen instead of scrolling.
  flexShrink: 1,
  backgroundColor: semantic.page,
  borderTopStartRadius: RADIUS_PX.floating,
  borderTopEndRadius: RADIUS_PX.floating,
  paddingTop: 8,
};
