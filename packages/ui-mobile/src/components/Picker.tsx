// Not in the package.json of this package: once there, a fresh install gives the React 19 types
// of the phone app to the site and the API, which then no longer compile.
import { RADIUS_PX, TOUCH_TARGET_PX, matchesSearch } from '@ecole-saas/shared';
import { useMemo, useState } from 'react';
import { FlatList, Modal, TextInput, View, type ViewStyle } from 'react-native';
import { useFace } from '../lib/arabic-faces';
import { useUiTexts } from '../texts';
import { useTheme } from '../theme';
import { semantic, statusColors } from '../tokens/colors';
import { AboveKeyboard } from './AboveKeyboard';
import { Choice } from './Choice';
import { Icon } from './Icon';
import { SHEET, VEIL } from './sheet-look';
import { SheetHeader } from './SheetHeader';
import { Tap } from './Tap';
import { Text } from './Text';

export interface PickerOption {
  value: string;
  label: string;
  /** Secondary line (e.g. an email or level). */
  hint?: string;
}

interface PickerProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: PickerOption[];
  required?: boolean;
  error?: string;
  /** Helper text shown below the field when there is no error. */
  hint?: string;
  placeholder?: string;
  /** Text shown inside the sheet when no option matches the search. */
  emptyText?: string;
  /** Disable opening (e.g. when there are no options). */
  disabled?: boolean;
}

/** The frame of a field, as in FormField. */
const FRAME: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  minHeight: TOUCH_TARGET_PX.mobile,
  borderWidth: 1,
  borderRadius: RADIUS_PX.control,
  paddingHorizontal: 12,
};

const SEARCH: ViewStyle = {
  marginHorizontal: 16,
  marginTop: 12,
  marginBottom: 4,
  borderColor: semantic.control,
  backgroundColor: semantic.card,
};

/**
 * Searchable single-choice picker — the mobile twin of the web `ComboPicker`.
 * Tapping the field opens a full-height sheet with a search box and a filtered
 * list. Every choice list in the app uses this (no raw id text inputs).
 */
export function Picker({
  label,
  value,
  onChange,
  options,
  required,
  error,
  hint,
  placeholder,
  emptyText,
  disabled,
}: PickerProps) {
  const texts = useUiTexts();
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value) ?? null;
  const shown = selected?.label ?? placeholder ?? texts.choose;
  const shownTone = disabled ? 'disabled' : selected ? 'default' : 'muted';

  return (
    <View style={{ marginBottom: 16 }}>
      <Text variant="label" style={{ marginBottom: 4 }}>
        {label}
        {required ? (
          <Text variant="label" tone="negative">
            {' *'}
          </Text>
        ) : null}
      </Text>

      <Tap
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityLabel={`${label}. ${shown}`}
        tint="sunken"
        style={[
          FRAME,
          {
            borderColor: error ? statusColors.negative.fg : semantic.control,
            backgroundColor: disabled ? semantic.sunken : semantic.card,
          },
        ]}
      >
        <Text numberOfLines={1} tone={shownTone} style={{ flex: 1 }}>
          {shown}
        </Text>
        <Icon name="chevron-down" size={20} tone={disabled ? 'disabled' : 'muted'} />
      </Tap>

      {error || hint ? (
        <Text variant="hint" tone={error ? 'negative' : 'muted'} style={{ marginTop: 4 }}>
          {error || hint}
        </Text>
      ) : null}

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Choices
          label={label}
          value={value}
          options={options}
          emptyText={emptyText ?? texts.noResult}
          onPick={(picked) => {
            onChange(picked);
            setOpen(false);
          }}
          onClose={() => setOpen(false)}
        />
      </Modal>
    </View>
  );
}

interface ChoicesProps extends Pick<PickerProps, 'label' | 'value' | 'options'> {
  emptyText: string;
  onPick: (value: string) => void;
  onClose: () => void;
}

/** The sheet with every option, and a field to search among them. */
function Choices({ label, value, options, emptyText, onPick, onClose }: ChoicesProps) {
  const [query, setQuery] = useState('');
  const filtered = useMemo(
    () => options.filter((o) => matchesSearch(`${o.label} ${o.hint ?? ''}`, query)),
    [options, query],
  );
  return (
    <View style={VEIL}>
      <AboveKeyboard style={{ maxHeight: '80%' }}>
        <View style={SHEET}>
          <SheetHeader title={label} onClose={onClose} />
          <SearchInList query={query} onSearch={setQuery} />
          <FlatList
            data={filtered}
            keyExtractor={(o) => o.value}
            keyboardShouldPersistTaps="handled"
            accessibilityRole="radiogroup"
            accessibilityLabel={label}
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
            ListEmptyComponent={
              <Text tone="muted" style={{ padding: 16, textAlign: 'center' }}>
                {emptyText}
              </Text>
            }
            renderItem={({ item }) => (
              <OptionRow
                option={item}
                isChosen={item.value === value}
                onPick={() => onPick(item.value)}
              />
            )}
          />
        </View>
      </AboveKeyboard>
    </View>
  );
}

function SearchInList({ query, onSearch }: { query: string; onSearch: (text: string) => void }) {
  const texts = useUiTexts();
  // What will be typed is not known: in an Arabic page its face writes Latin letters too.
  const { fontFamily, fontSize } = useFace('body');
  return (
    <View style={[FRAME, SEARCH]}>
      <Icon name="search" size={20} tone="muted" />
      <TextInput
        value={query}
        onChangeText={onSearch}
        placeholder={texts.search}
        placeholderTextColor={semantic.textMuted}
        autoCapitalize="none"
        autoCorrect={false}
        accessibilityLabel={texts.searchInList}
        style={{
          flex: 1,
          // Without it, a browser never makes the field narrower than its own width.
          minWidth: 0,
          height: TOUCH_TARGET_PX.mobile - 2,
          // The ring that a browser draws around the field being typed in stays off the text.
          paddingHorizontal: 8,
          fontFamily,
          fontSize,
          color: semantic.text,
        }}
      />
    </View>
  );
}

interface OptionRowProps {
  option: PickerOption;
  isChosen: boolean;
  onPick: () => void;
}

function OptionRow({ option, isChosen, onPick }: OptionRowProps) {
  const theme = useTheme();
  return (
    <Choice
      role="radio"
      isChosen={isChosen}
      onPress={onPick}
      accessibilityLabel={option.label}
      style={[
        FRAME,
        {
          paddingVertical: 11,
          marginTop: 8,
          borderColor: isChosen ? theme.primary : semantic.hairline,
          backgroundColor: isChosen ? theme.primaryTint : semantic.card,
        },
      ]}
    >
      <View style={{ flex: 1 }}>
        <Text>{option.label}</Text>
        {option.hint ? (
          <Text variant="hint" tone="muted">
            {option.hint}
          </Text>
        ) : null}
      </View>
      {isChosen ? <Icon name="check" size={20} color={theme.primaryText} /> : null}
    </Choice>
  );
}
