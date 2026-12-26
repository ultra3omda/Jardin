import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useState } from 'react';
import { Platform, TextInput, type TextStyle } from 'react-native';

import { semantic, textVariants, useTheme } from '@klasso/ui-mobile';

/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

interface SearchFieldProps {
  /** What it looks for: "Rechercher un élève". */
  label: string;
  value: string;
  onChange: (text: string) => void;
}

const { fontFamily, fontSize } = textVariants.body;

/** The ring of the field that has the focus, as around every field (`FormField`). */
const RING: TextStyle = { outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 };

/** Without the focus, a browser draws no ring of its own. */
const NO_RING = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object as TextStyle) : null;

/** The search box above a list: a field like the others, whose outline shows where to type. */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  const theme = useTheme();
  const [hasFocus, setFocus] = useState(false);
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      onFocus={() => setFocus(true)}
      onBlur={() => setFocus(false)}
      placeholder={label}
      placeholderTextColor={semantic.textMuted}
      accessibilityLabel={label}
      maxLength={LONGEST_SEARCH}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      style={[
        {
          minHeight: TOUCH_TARGET_PX.mobile,
          paddingHorizontal: 12,
          borderWidth: 1,
          borderRadius: RADIUS_PX.control,
          borderColor: hasFocus ? theme.primary : semantic.control,
          backgroundColor: semantic.card,
          fontFamily,
          fontSize,
          color: semantic.text,
        },
        hasFocus ? [RING, { outlineColor: theme.primary }] : NO_RING,
      ]}
    />
  );
}
