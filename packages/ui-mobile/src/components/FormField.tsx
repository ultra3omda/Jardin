import { useContext } from 'react';
import { Text, TextInput, View, type TextInputProps } from 'react-native';
import { sanitizeDecimal } from '../decimal';
import { colors } from '../tokens/colors';
import { radius } from '../tokens/spacing';
import { SheetTyping } from './sheet-question';

interface FormFieldProps extends Omit<TextInputProps, 'style'> {
  /** Field label shown above the input. */
  label: string;
  /** Marks the field as required (adds a coral asterisk). */
  required?: boolean;
  /** Inline validation error, shown in red below the input. */
  error?: string;
  /** Helper text shown below the input when there is no error. */
  hint?: string;
  /** How what was typed is understood, shown below the input even when there is an error. */
  reading?: string;
  /** Cleans the text at each key; a decimal pad has a cleaning of its own. */
  clean?: (text: string) => string;
  /** Render as a multi-line textarea. */
  multiline?: boolean;
}

/**
 * Labeled text input used across all mobile write forms. Mirrors the web
 * field pattern (label + input + error). For choice fields use `Picker`.
 *
 * With `keyboardType="decimal-pad"` the value is always a clean decimal number:
 * a comma typed on a French or Arabic keyboard arrives as a point, unless `clean`
 * says otherwise.
 */
export function FormField({
  label,
  required,
  error,
  hint,
  reading,
  clean,
  multiline,
  onChangeText,
  ...inputProps
}: FormFieldProps) {
  const cleaned =
    clean ?? (inputProps.keyboardType === 'decimal-pad' ? sanitizeDecimal : undefined);
  const noteTyping = useContext(SheetTyping);
  function type(text: string) {
    noteTyping?.();
    onChangeText?.(cleaned ? cleaned(text) : text);
  }
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}>
        {label}
        {required ? <Text style={{ color: colors.action }}> *</Text> : null}
      </Text>
      <TextInput
        {...inputProps}
        onChangeText={type}
        multiline={multiline}
        placeholderTextColor={colors.muted}
        accessibilityLabel={label}
        style={{
          minHeight: multiline ? 88 : 46,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.outline,
          borderRadius: radius.md,
          backgroundColor: colors.surface,
          paddingHorizontal: 12,
          paddingVertical: multiline ? 10 : 0,
          fontSize: 15,
          color: colors.ink[900],
          textAlignVertical: multiline ? 'top' : 'center',
        }}
      />
      {reading ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}
        >
          {reading}
        </Text>
      ) : null}
      {error ? (
        <Text style={{ fontSize: 12, color: colors.danger, marginTop: 4 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>{hint}</Text>
      ) : null}
    </View>
  );
}
