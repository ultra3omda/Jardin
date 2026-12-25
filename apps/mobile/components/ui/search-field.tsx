import { TextInput } from 'react-native';

import { colors, fonts, radius } from '@klasso/ui-mobile';

/** The longest text the API searches for. */
const LONGEST_SEARCH = 100;

interface SearchFieldProps {
  /** What it looks for: "Rechercher un élève". */
  label: string;
  value: string;
  onChange: (text: string) => void;
}

/** The search box above a list. */
export function SearchField({ label, value, onChange }: SearchFieldProps) {
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={label}
      placeholderTextColor={colors.ink[500]}
      accessibilityLabel={label}
      maxLength={LONGEST_SEARCH}
      autoCapitalize="none"
      autoCorrect={false}
      returnKeyType="search"
      style={{
        backgroundColor: colors.surface,
        borderRadius: radius.md,
        paddingHorizontal: 14,
        paddingVertical: 12,
        fontSize: 14,
        color: colors.ink[900],
        borderWidth: 1,
        borderColor: colors.line,
        fontFamily: fonts.body,
      }}
    />
  );
}
