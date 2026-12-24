import { useEffect, useState, type ReactNode } from 'react';
import {
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

interface AboveKeyboardProps {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Height of what is above it on the screen, such as a title bar. */
  offset?: number;
}

/**
 * Keeps what it holds above the keyboard. Android needs it as much as an iPhone: it no longer
 * shrinks the window of an app that is drawn behind the bars of the system.
 */
export function AboveKeyboard({ children, style, offset = 0 }: AboveKeyboardProps) {
  const isOpen = useIsKeyboardOpen();
  return (
    <KeyboardAvoidingView
      behavior="padding"
      // Android places a closed keyboard above the bar of the system: a gap would stay there.
      enabled={Platform.OS === 'ios' || isOpen}
      keyboardVerticalOffset={offset}
      style={style}
    >
      {children}
    </KeyboardAvoidingView>
  );
}

function useIsKeyboardOpen(): boolean {
  const [isOpen, setOpen] = useState(() => Keyboard.isVisible());
  useEffect(() => {
    const listeners = [
      Keyboard.addListener('keyboardDidShow', () => setOpen(true)),
      Keyboard.addListener('keyboardDidHide', () => setOpen(false)),
    ];
    return () => listeners.forEach((listener) => listener.remove());
  }, []);
  return isOpen;
}
