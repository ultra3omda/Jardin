import { useCallback, useState, type ReactNode } from 'react';
import { Keyboard, Modal, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useUiTexts } from '../texts';
import { semantic } from '../tokens/colors';
import { AboveKeyboard } from './AboveKeyboard';
import { ConfirmDialog } from './ConfirmDialog';
import { SHEET, VEIL } from './sheet-look';
import { SheetQuestion, SheetTyping } from './sheet-question';
import { SheetHeader } from './SheetHeader';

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
      <View style={VEIL}>
        <AboveKeyboard style={{ maxHeight: '92%' }}>
          <View style={SHEET}>
            <SheetHeader title={title} onClose={onClose} isBusy={isBusy} />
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

function Footer({ children }: { children: ReactNode }) {
  return (
    <View
      style={{
        padding: 16,
        paddingBottom: Platform.OS === 'ios' ? 28 : 16,
        borderTopWidth: 1,
        borderTopColor: semantic.hairline,
      }}
    >
      {children}
    </View>
  );
}
