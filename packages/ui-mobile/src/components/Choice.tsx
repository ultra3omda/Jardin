import { Platform, Pressable, type PressableProps } from 'react-native';

interface ChoiceProps extends Omit<
  PressableProps,
  'role' | 'accessibilityRole' | 'accessibilityState' | 'onPress'
> {
  /** One answer among several, a box to tick, or a part of the screen. */
  role: 'radio' | 'checkbox' | 'tab';
  isChosen: boolean;
  onPress: () => void;
}

interface KeyPress {
  key: string;
  repeat: boolean;
  preventDefault: () => void;
}

/** In a browser, the space bar only presses the buttons by itself. */
function chosenWithSpace(onPress: () => void) {
  return {
    onKeyDown: (event: KeyPress) => {
      if (event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) onPress();
    },
  };
}

/**
 * Something to choose. Its state goes through `aria-*`: the web build ignores
 * `accessibilityState`, and a screen reader then never says what is chosen.
 */
export function Choice({ role, isChosen, onPress, disabled, ...props }: ChoiceProps) {
  const state = role === 'tab' ? { 'aria-selected': isChosen } : { 'aria-checked': isChosen };
  const keyboard = Platform.OS === 'web' && !disabled ? chosenWithSpace(onPress) : null;
  return (
    <Pressable
      {...props}
      {...state}
      {...keyboard}
      accessibilityRole={role}
      onPress={onPress}
      disabled={disabled}
    />
  );
}
