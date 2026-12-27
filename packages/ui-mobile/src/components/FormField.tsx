// Not in the package.json of this package: see Picker.tsx.
import { RADIUS_PX, TOUCH_TARGET_PX } from '@ecole-saas/shared';
import { useContext, useState, type ReactNode, type Ref } from 'react';
import {
  Platform,
  TextInput,
  View,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { sanitizeDecimal } from '../decimal';
import { useFace } from '../lib/arabic-faces';
import { useTheme } from '../theme';
import { semantic, statusColors } from '../tokens/colors';
import { SheetTyping } from './sheet-question';
import { Text } from './Text';

interface FormFieldProps extends Omit<TextInputProps, 'style'> {
  /** Field label shown above the input. */
  label: string;
  /** Marks the field as required (adds an asterisk). */
  required?: boolean;
  /** Inline validation error, shown below the input. */
  error?: string;
  /**
   * Reads the error out as soon as it appears: for a refusal that nothing else on the screen says.
   * A form that says it in a notice already leaves this out, or it would be heard twice.
   */
  announcesError?: boolean;
  /** Helper text shown below the input when there is no error. */
  hint?: string;
  /** How what was typed is understood, shown below the input even when there is an error. */
  reading?: string;
  /** Cleans the text at each key; a decimal pad has a cleaning of its own. */
  clean?: (text: string) => string;
  /** Render as a multi-line textarea. */
  multiline?: boolean;
  /** What stands inside the field, at its end: the eye of a password. */
  trailing?: ReactNode;
  /** The input itself, for a screen that gives it the focus back. */
  inputRef?: Ref<TextInput>;
}

const TEXTAREA_HEIGHT = 96;
const INSIDE = 12;

const FRAME: ViewStyle = {
  flexDirection: 'row',
  borderWidth: 1,
  borderRadius: RADIUS_PX.control,
  backgroundColor: semantic.card,
};

/** The ring of the field that has the focus, where the phone or the browser can draw one. */
const RING: ViewStyle = { outlineStyle: 'solid', outlineWidth: 2, outlineOffset: 2 };

/** The frame shows the focus: a browser does not draw its own ring inside it. */
const NO_RING_INSIDE = Platform.OS === 'web' ? ({ outlineStyle: 'none' } as object as TextStyle) : null;

// Without `minWidth`, a browser never makes a field narrower than its own width: two fields side
// by side would overflow their frames on a phone.
const TYPED: TextStyle = { flex: 1, minWidth: 0, color: semantic.text };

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
  announcesError,
  clean,
  multiline,
  trailing,
  inputRef,
  onChangeText,
  onFocus,
  onBlur,
  ...inputProps
}: FormFieldProps) {
  const theme = useTheme();
  // What will be typed is not known: in an Arabic page its face writes Latin letters too.
  const { fontFamily, fontSize } = useFace('body');
  const [hasFocus, setFocus] = useState(false);
  const cleaned =
    clean ?? (inputProps.keyboardType === 'decimal-pad' ? sanitizeDecimal : undefined);
  const noteTyping = useContext(SheetTyping);
  function type(text: string) {
    noteTyping?.();
    onChangeText?.(cleaned ? cleaned(text) : text);
  }
  const outline = error ? statusColors.negative.fg : hasFocus ? theme.primary : semantic.control;
  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="label" style={{ marginBottom: 4 }}>
        {label}
        {required ? <Text variant="label" tone="negative">{' *'}</Text> : null}
      </Text>
      <View
        style={[
          FRAME,
          { borderColor: outline, alignItems: multiline ? 'stretch' : 'center' },
          hasFocus ? [RING, { outlineColor: theme.primary }] : null,
        ]}
      >
        <TextInput
          {...inputProps}
          ref={inputRef}
          onChangeText={type}
          onFocus={(event) => {
            setFocus(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setFocus(false);
            onBlur?.(event);
          }}
          multiline={multiline}
          placeholderTextColor={semantic.textMuted}
          accessibilityLabel={label}
          accessibilityHint={error}
          style={[
            TYPED,
            NO_RING_INSIDE,
            {
              fontFamily,
              fontSize,
              minHeight: multiline ? TEXTAREA_HEIGHT : TOUCH_TARGET_PX.mobile,
              paddingHorizontal: INSIDE,
              paddingVertical: multiline ? INSIDE : 0,
              textAlignVertical: multiline ? 'top' : 'center',
            },
          ]}
        />
        {trailing}
      </View>
      {reading ? (
        <Text
          variant="hint"
          tone="muted"
          accessibilityLiveRegion="polite"
          style={{ marginTop: 4 }}
        >
          {reading}
        </Text>
      ) : null}
      {error ? (
        <Text
          variant="hint"
          tone="negative"
          accessibilityRole={announcesError ? 'alert' : undefined}
          style={{ marginTop: 4 }}
        >
          {error}
        </Text>
      ) : hint ? (
        <Text variant="hint" tone="muted" style={{ marginTop: 4 }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}
