// Not in the package.json of this package: once there, a fresh install gives the React 19 types
// of the phone app to the site and the API, which then no longer compile.
import { matchesSearch } from '@ecole-saas/shared';
import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, Text, TextInput, View } from 'react-native';
import { colors } from '../tokens/colors';
import { radius } from '../tokens/spacing';
import { useUiTexts } from '../texts';
import { useTheme } from '../theme';
import { AboveKeyboard } from './AboveKeyboard';
import { Choice } from './Choice';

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
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const selected = options.find((o) => o.value === value) ?? null;
  const shown = selected?.label ?? placeholder ?? texts.choose;

  const filtered = useMemo(
    () => options.filter((o) => matchesSearch(`${o.label} ${o.hint ?? ''}`, query)),
    [options, query],
  );

  function pick(v: string) {
    onChange(v);
    setOpen(false);
    setQuery('');
  }

  return (
    <View style={{ marginBottom: 14 }}>
      <Text
        style={{ fontSize: 13, fontWeight: '600', color: colors.ink[700], marginBottom: 6 }}
      >
        {label}
        {required ? <Text style={{ color: colors.action }}> *</Text> : null}
      </Text>

      <Pressable
        onPress={() => setOpen(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={`${label}. ${shown}`}
        style={{
          minHeight: 46,
          borderWidth: 1,
          borderColor: error ? colors.danger : colors.outline,
          borderRadius: radius.md,
          backgroundColor: disabled ? colors.paper[50] : colors.surface,
          paddingHorizontal: 12,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          opacity: disabled ? 0.6 : 1,
        }}
      >
        <Text
          numberOfLines={1}
          style={{
            flex: 1,
            fontSize: 15,
            color: selected ? colors.ink[900] : colors.muted,
          }}
        >
          {shown}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>

      {error ? (
        <Text style={{ fontSize: 12, color: colors.danger, marginTop: 4 }}>{error}</Text>
      ) : hint ? (
        <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>{hint}</Text>
      ) : null}

      <Modal
        visible={open}
        animationType="slide"
        transparent
        onRequestClose={() => setOpen(false)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(15,20,25,0.4)', justifyContent: 'flex-end' }}>
          <AboveKeyboard style={{ maxHeight: '80%' }}>
          <View
            style={{
              // Without this, a long list goes on below the screen instead of scrolling.
              flexShrink: 1,
              backgroundColor: colors.paper[50],
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingTop: 12,
            }}
          >
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: 16,
                paddingBottom: 12,
              }}
            >
              <Text style={{ fontSize: 16, fontWeight: '700', color: colors.ink[900] }}>{label}</Text>
              <Pressable
                onPress={() => setOpen(false)}
                accessibilityRole="button"
                accessibilityLabel={texts.close}
                hitSlop={8}
              >
                <Ionicons name="close" size={24} color={colors.ink[500]} />
              </Pressable>
            </View>

            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: colors.outline,
                  borderRadius: radius.md,
                  paddingHorizontal: 10,
                }}
              >
                <Ionicons name="search" size={18} color={colors.muted} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder={texts.search}
                  placeholderTextColor={colors.muted}
                  autoCapitalize="none"
                  autoCorrect={false}
                  accessibilityLabel={texts.searchInList}
                  style={{
                    flex: 1,
                    height: 44,
                    marginStart: 2,
                    // The ring that a browser draws around the field being typed in stays off the text.
                    paddingHorizontal: 6,
                    fontSize: 15,
                    color: colors.ink[900],
                  }}
                />
              </View>
            </View>

            <FlatList
              data={filtered}
              keyExtractor={(o) => o.value}
              keyboardShouldPersistTaps="handled"
              accessibilityRole="radiogroup"
              accessibilityLabel={label}
              contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 32 }}
              ListEmptyComponent={
                <Text style={{ padding: 16, color: colors.muted, textAlign: 'center' }}>
                  {emptyText ?? texts.noResult}
                </Text>
              }
              renderItem={({ item }) => {
                const isSel = item.value === value;
                return (
                  <Choice
                    role="radio"
                    isChosen={isSel}
                    onPress={() => pick(item.value)}
                    accessibilityLabel={item.label}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 12,
                      paddingHorizontal: 12,
                      marginTop: 8,
                      borderRadius: radius.md,
                      backgroundColor: isSel ? theme.primaryTint : colors.surface,
                      borderWidth: 1,
                      borderColor: isSel ? theme.primaryTint : colors.line,
                    }}
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink[900] }}>
                        {item.label}
                      </Text>
                      {item.hint ? (
                        <Text style={{ fontSize: 12, color: colors.ink[500], marginTop: 2 }}>
                          {item.hint}
                        </Text>
                      ) : null}
                    </View>
                    {isSel ? (
                      <Ionicons name="checkmark-circle" size={20} color={colors.action} />
                    ) : null}
                  </Choice>
                );
              }}
            />
          </View>
          </AboveKeyboard>
        </View>
      </Modal>
    </View>
  );
}
