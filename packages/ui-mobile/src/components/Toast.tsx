// Not in the package.json of this package (see Picker.tsx): the app gives the edges of the phone.
import { MOTION_MS, RADIUS_PX, STATUS_SHAPE } from '@ecole-saas/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Context,
  type ReactNode,
} from 'react';
import { AccessibilityInfo, Animated, Platform, View, type ViewStyle } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useReducedMotion } from '../lib/use-reduced-motion';
import { semantic, statusColors } from '../tokens/colors';
import { Icon } from './Icon';
import { Tap } from './Tap';
import { Text } from './Text';

export interface ToastOptions {
  /** One short sentence: what has just happened. */
  message: string;
  role?: 'positive' | 'negative' | 'info';
  /** One thing to do about it, such as undoing. It then stays a little longer. */
  actionLabel?: string;
  onAction?: () => void;
}

interface ToastApi {
  /** Shows a toast; the one on the screen, if any, gives way to it. */
  show: (toast: ToastOptions) => void;
  hide: () => void;
}

/** Typed by its package with the React types of the site (18), which ours (19) do not accept. */
const PhoneEdges = SafeAreaInsetsContext as unknown as Context<{ bottom: number } | null>;

/** Without a provider nothing is shown and nothing breaks: the app mounts one at its root. */
const ToastContext = createContext<ToastApi>({ show: () => undefined, hide: () => undefined });

export function useToast(): ToastApi {
  return useContext(ToastContext);
}

const STAYS_MS = 4000;
const STAYS_WITH_AN_ACTION_MS = 6000;
/** How far below its place it starts from. */
const RISE = 8;
const MARGIN = 16;
/** A browser has no native driver, and says so at each animation. */
const onTheNativeSide = () => Platform.OS !== 'web';

interface Shown extends ToastOptions {
  /** A new number for each toast, even one that says the same thing again. */
  id: number;
}

interface ToastProviderProps {
  children: ReactNode;
  /** Height of what stands at the bottom of the screen, such as the bar of the tabs. */
  bottomOffset?: number;
}

/** Holds the one toast of the app, above the bar of the tabs and the edge of the phone. */
export function ToastProvider({ children, bottomOffset = 0 }: ToastProviderProps) {
  const [shown, setShown] = useState<Shown | null>(null);
  const count = useRef(0);
  const show = useCallback((toast: ToastOptions) => {
    count.current += 1;
    setShown({ ...toast, id: count.current });
  }, []);
  const hide = useCallback(() => setShown(null), []);
  const api = useMemo(() => ({ show, hide }), [show, hide]);
  const edge = useContext(PhoneEdges)?.bottom ?? 0;

  return (
    <ToastContext.Provider value={api}>
      {children}
      <View
        pointerEvents="box-none"
        style={{
          position: 'absolute',
          start: MARGIN,
          end: MARGIN,
          bottom: edge + bottomOffset + MARGIN,
        }}
      >
        {shown ? <ToastBar key={shown.id} toast={shown} onGone={hide} /> : null}
      </View>
    </ToastContext.Provider>
  );
}

/** Comes in, stays, goes out; then tells its provider that it is gone. */
function useComingAndGoing(stays: number, onGone: () => void): [Animated.Value, () => void] {
  const isStill = useReducedMotion();
  const presence = useRef(new Animated.Value(0)).current;
  const still = useRef(isStill);
  still.current = isStill;

  const leave = useCallback(() => {
    Animated.timing(presence, {
      toValue: 0,
      duration: still.current ? 0 : MOTION_MS.leave,
      useNativeDriver: onTheNativeSide(),
    }).start(({ finished }) => {
      if (finished) onGone();
    });
  }, [presence, onGone]);

  useEffect(() => {
    Animated.timing(presence, {
      toValue: 1,
      duration: still.current ? 0 : MOTION_MS.reveal,
      useNativeDriver: onTheNativeSide(),
    }).start();
    const timer = setTimeout(leave, stays);
    return () => clearTimeout(timer);
  }, [presence, leave, stays]);

  return [presence, leave];
}

/** A bar on the night colour, as high as a finger needs when it offers something. */
const BAR: ViewStyle = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: 12,
  minHeight: 48,
  paddingVertical: 12,
  paddingHorizontal: 16,
  borderRadius: RADIUS_PX.container,
  backgroundColor: semantic.night,
};

const ON_NIGHT = { color: semantic.card };

function ToastBar({ toast, onGone }: { toast: Shown; onGone: () => void }) {
  const { message, role = 'positive', actionLabel, onAction } = toast;
  const hasAction = Boolean(actionLabel && onAction);
  const isStill = useReducedMotion();
  const [presence, leave] = useComingAndGoing(
    hasAction ? STAYS_WITH_AN_ACTION_MS : STAYS_MS,
    onGone,
  );

  useEffect(() => {
    // Android reads a live region when it appears: saying it too would read the message twice.
    if (Platform.OS !== 'android') AccessibilityInfo.announceForAccessibility(message);
  }, [message]);

  const rise = presence.interpolate({ inputRange: [0, 1], outputRange: [RISE, 0] });
  return (
    <Animated.View
      accessibilityLiveRegion="polite"
      // Under « reduce animations » nothing moves any more.
      style={[BAR, { opacity: presence, transform: isStill ? [] : [{ translateY: rise }] }]}
    >
      <Icon name={STATUS_SHAPE[role]} color={statusColors[role].bg} />
      <Text variant="hint" style={[ON_NIGHT, { flex: 1 }]}>
        {message}
      </Text>
      {hasAction ? (
        <Tap
          tint="none"
          onPress={() => {
            onAction?.();
            leave();
          }}
          style={{ justifyContent: 'center', marginVertical: -12 }}
        >
          <Text variant="hintStrong" style={[ON_NIGHT, { textDecorationLine: 'underline' }]}>
            {actionLabel}
          </Text>
        </Tap>
      ) : null}
    </Animated.View>
  );
}
