import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';

export interface ToastState {
  message: string;
  variant?: 'success' | 'error';
  id: number;
}

interface ActionToastProps {
  toast: ToastState | null;
  onHide?: () => void;
}

export function ActionToast({ toast, onHide }: ActionToastProps) {
  const insets = useSafeAreaInsets();
  const [visible, setVisible] = useState(false);
  const [current, setCurrent] = useState<ToastState | null>(null);

  const toastAnim = useRef(new Animated.Value(0)).current;
  const iconScale = useRef(new Animated.Value(0.35)).current;
  const iconOpacity = useRef(new Animated.Value(0)).current;
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!toast) return;
    if (timerRef.current) clearTimeout(timerRef.current);

    setCurrent(toast);
    setVisible(true);
    toastAnim.stopAnimation();
    iconScale.stopAnimation();
    iconOpacity.stopAnimation();

    toastAnim.setValue(0);
    iconScale.setValue(0.35);
    iconOpacity.setValue(0);

    Animated.parallel([
      Animated.timing(toastAnim, {
        toValue: 1,
        duration: 220,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.spring(iconScale, {
        toValue: 1,
        friction: 6,
        tension: 90,
        useNativeDriver: true,
      }),
      Animated.timing(iconOpacity, {
        toValue: 1,
        duration: 240,
        delay: 60,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();

    timerRef.current = setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 190,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setVisible(false);
          onHide?.();
        }
      });
    }, 2400);

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [iconOpacity, iconScale, onHide, toast, toastAnim]);

  if (!visible || !current) return null;

  const isError = current.variant === 'error';

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.toastWrap,
        {
          bottom: Math.max(insets.bottom, 16) + 18,
          opacity: toastAnim,
          transform: [
            {
              translateY: toastAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [16, 0],
              }),
            },
          ],
        },
      ]}
    >
      <Animated.View
        style={[
          styles.toastCircle,
          {
            backgroundColor: isError ? ISOLI_THEME.colors.danger : '#16A34A',
            transform: [{ scale: iconScale }],
          },
        ]}
      >
        <Animated.View style={{ opacity: iconOpacity }}>
          <Ionicons
            name={isError ? 'alert' : 'checkmark'}
            size={15}
            color="#FFFFFF"
          />
        </Animated.View>
      </Animated.View>
      <Text style={styles.toastText} numberOfLines={2}>
        {current.message}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  toastWrap: {
    position: 'absolute',
    alignSelf: 'center',
    maxWidth: '90%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 9999,
    zIndex: 60,
  },
  toastCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
  },
});
