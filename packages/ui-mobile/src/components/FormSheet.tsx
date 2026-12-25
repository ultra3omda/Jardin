import { Ionicons } from '@expo/vector-icons';
import { useCallback, useState, type ReactNode } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { colors } from '../tokens/colors';
import { useUiTexts } from '../texts';
import { AboveKeyboard } from './AboveKeyboard';
import { ConfirmDialog } from './ConfirmDialog';
import { SheetQuestion, SheetTyping } from './sheet-question';

interface FormSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Sticky footer, typically a row of Buttons. */
  footer?: ReactNode;
  /** What it sent is on its way: nothing closes it before the answer, which is read in it. */
  isBusy?: boolean;
  /** `onClose` asks by itself before anything is lost. */
  hasOwnQuestion?: boolean;
}

/**
 * Slide-up sheet hosting a create/edit form: header with title + close, a
 * scrollable body, and an optional sticky footer. Reused by all "create" flows.
 * The back button of the phone, easily touched by mistake, asks before it loses what was typed.
 */
export function FormSheet({
  visible,
  title,
  onClose,
  children,
  footer,
  isBusy = false,
  hasOwnQuestion = false,
}: FormSheetProps) {
  const texts = useUiTexts();
  const { question, ask } = useQuestion();
  const [hasTyped, setHasTyped] = useState(false);
  const [isLeaving, setLeaving] = useState(false);
  const noteTyping = useCallback(() => setHasTyped(true), []);

  function goBack() {
    if (isBusy) return;
    if (hasTyped && !hasOwnQuestion) setLeaving(true);
    else onClose();
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={goBack}>
      <View style={{ flex: 1, backgroundColor: 'rgba(15,20,25,0.4)', justifyContent: 'flex-end' }}>
        <AboveKeyboard style={{ maxHeight: '92%' }}>
          <View
            style={{
              // Without this, a long form pushes the footer below the screen instead of scrolling.
              flexShrink: 1,
              backgroundColor: colors.paper[50],
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              paddingTop: 12,
            }}
          >
            <Header title={title} onClose={onClose} isBusy={isBusy} />
            <ScrollView
              contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
              keyboardShouldPersistTaps="handled"
            >
              <SheetQuestion.Provider value={ask}>
                <SheetTyping.Provider value={noteTyping}>{children}</SheetTyping.Provider>
              </SheetQuestion.Provider>
            </ScrollView>
            {footer ? <Footer>{footer}</Footer> : null}
          </View>
        </AboveKeyboard>
      </View>
      {question ? (
        <View style={StyleSheet.absoluteFill} accessibilityViewIsModal>
          {question}
        </View>
      ) : null}
      <ConfirmDialog
        visible={isLeaving}
        title={texts.closeQuestion}
        message={texts.typedLost}
        confirmLabel={texts.closeWithoutSaving}
        cancelLabel={texts.stay}
        destructive
        onConfirm={() => {
          setLeaving(false);
          onClose();
        }}
        onCancel={() => setLeaving(false)}
      />
    </Modal>
  );
}

/** The question asked by something in the sheet, drawn above it. The keyboard would hide it. */
function useQuestion() {
  const [question, setQuestion] = useState<ReactNode>(null);
  const ask = useCallback((asked: ReactNode) => {
    if (asked) Keyboard.dismiss();
    setQuestion(asked);
  }, []);
  return { question, ask };
}

interface HeaderProps {
  title: string;
  onClose: () => void;
  isBusy: boolean;
}

function Header({ title, onClose, isBusy }: HeaderProps) {
  const { close } = useUiTexts();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingBottom: 12,
        borderBottomWidth: 1,
        borderBottomColor: colors.line,
      }}
    >
      <Text style={{ fontSize: 17, fontWeight: '700', color: colors.ink[900] }}>{title}</Text>
      <Pressable
        onPress={onClose}
        disabled={isBusy}
        accessibilityRole="button"
        accessibilityLabel={close}
        hitSlop={8}
      >
        <Ionicons name="close" size={24} color={isBusy ? colors.line : colors.ink[500]} />
      </Pressable>
    </View>
  );
}

function Footer({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 28 : 16,
        borderTopWidth: 1,
        borderTopColor: colors.line,
      }}
    >
      {children}
    </View>
  );
}
