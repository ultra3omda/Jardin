import { useEffect, useState } from 'react';
import { Keyboard, Platform } from 'react-native';

/** An iPhone says that its keyboard is coming; Android only once it is there. */
const [OPENS, CLOSES] =
  Platform.OS === 'ios'
    ? (['keyboardWillShow', 'keyboardWillHide'] as const)
    : (['keyboardDidShow', 'keyboardDidHide'] as const);

/** Whether the keyboard of the phone is on the screen. A browser never says so. */
export function useKeyboardOpen(): boolean {
  const [isOpen, setOpen] = useState(false);

  useEffect(() => {
    const opened = Keyboard.addListener(OPENS, () => setOpen(true));
    const closed = Keyboard.addListener(CLOSES, () => setOpen(false));
    return () => {
      opened.remove();
      closed.remove();
    };
  }, []);

  return isOpen;
}
