import { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Image, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ISOLI_THEME } from '@isoli/shared';

const WORD = 'ISOLI';

const FONT_BOLD = Platform.select({
  ios: 'System',
  android: 'sans-serif-medium',
  default: 'Poppins, system-ui, sans-serif',
});

interface PreloaderProps {
  onComplete?: () => void;
}

export function Preloader({ onComplete }: PreloaderProps) {
  const [charCount, setCharCount] = useState(0);
  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(1.14)).current;
  const magOpacity = useRef(new Animated.Value(0)).current;
  const magScale = useRef(new Animated.Value(0.2)).current;
  const containerOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(logoOpacity, {
        toValue: 1,
        duration: 440,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(logoScale, {
        toValue: 1,
        duration: 480,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [logoOpacity, logoScale]);

  useEffect(() => {
    if (charCount < WORD.length) {
      const timer = setTimeout(() => {
        setCharCount((prev) => prev + 1);
      }, 110);
      return () => clearTimeout(timer);
    }

    Animated.parallel([
      Animated.timing(magOpacity, {
        toValue: 1,
        duration: 180,
        useNativeDriver: true,
      }),
      Animated.spring(magScale, {
        toValue: 1,
        friction: 4,
        tension: 120,
        useNativeDriver: true,
      }),
    ]).start();

    const finishTimer = setTimeout(() => {
      Animated.timing(containerOpacity, {
        toValue: 0,
        duration: 260,
        easing: Easing.out(Easing.ease),
        useNativeDriver: true,
      }).start(() => {
        onComplete?.();
      });
    }, 620);

    return () => clearTimeout(finishTimer);
  }, [charCount, containerOpacity, magOpacity, magScale, onComplete]);

  return (
    <Animated.View style={[styles.container, { opacity: containerOpacity }]}>
      <Animated.View
        style={{
          opacity: logoOpacity,
          transform: [{ scale: logoScale }],
        }}
      >
        <Image
          source={require('../assets/images/logo.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="ISOLI Logo"
        />
      </Animated.View>

      <View style={styles.wordRow}>
        <Text style={styles.word}>{WORD.slice(0, charCount)}</Text>
        <Animated.View
          style={[
            styles.magWrapper,
            {
              opacity: magOpacity,
              transform: [{ scale: magScale }],
            },
          ]}
        >
          <Ionicons name="search" size={30} color={ISOLI_THEME.colors.accent} />
        </Animated.View>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: ISOLI_THEME.spacing.lg,
  },
  logo: {
    width: 136,
    height: 136,
    marginBottom: 16,
  },
  wordRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 50,
  },
  word: {
    fontFamily: FONT_BOLD,
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: 4,
    color: ISOLI_THEME.colors.primary,
  },
  magWrapper: {
    marginLeft: 4,
    marginTop: 2,
  },
});
