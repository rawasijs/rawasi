import { useCallback, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, space } from '@/theme';
import { Text } from './Text';
import { ToastContext } from './useToast';

/** A short line at the bottom that says what just happened, then goes. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback((m: string) => {
    if (timer.current) clearTimeout(timer.current);
    setMessage(m);
    timer.current = setTimeout(() => setMessage(null), 3500);
  }, []);
  return (
    <ToastContext.Provider value={show}>
      {children}
      {message ? (
        <View
          pointerEvents="none"
          style={[styles.toast, { bottom: insets.bottom + 72 }]}
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
        >
          <Text variant="small" color="surface" center>
            {message}
          </Text>
        </View>
      ) : null}
    </ToastContext.Provider>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    start: space.lg,
    end: space.lg,
    backgroundColor: colors.ink,
    borderRadius: radii.md,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
  },
});
