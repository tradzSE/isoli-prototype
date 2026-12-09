import { useEffect, useRef, useState } from 'react';
import { Link, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';
import { authApi } from '../../services/api';
import { useAuth } from '../../stores/authStore';

const FONT_REGULAR = Platform.select({
  ios: 'System',
  android: 'sans-serif',
  default: 'Poppins, system-ui, sans-serif',
});

const FONT_MEDIUM = Platform.select({
  ios: 'System',
  android: 'sans-serif-medium',
  default: 'Poppins, system-ui, sans-serif',
});

export default function LoginScreen() {
  const router = useRouter();
  const { setSession } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedPolicies, setAcceptedPolicies] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'password' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const logoOpacity = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.88)).current;
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerTranslateY = useRef(new Animated.Value(14)).current;
  const formOpacity = useRef(new Animated.Value(0)).current;
  const formTranslateY = useRef(new Animated.Value(18)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.stagger(110, [
      Animated.parallel([
        Animated.timing(logoOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          friction: 7,
          tension: 60,
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(headerOpacity, {
          toValue: 1,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(headerTranslateY, {
          toValue: 0,
          duration: 380,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
      Animated.parallel([
        Animated.timing(formOpacity, {
          toValue: 1,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(formTranslateY, {
          toValue: 0,
          duration: 420,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [formOpacity, formTranslateY, headerOpacity, headerTranslateY, logoOpacity, logoScale]);

  function handlePressIn() {
    Animated.spring(buttonScale, {
      toValue: 0.97,
      useNativeDriver: true,
    }).start();
  }

  function handlePressOut() {
    Animated.spring(buttonScale, {
      toValue: 1,
      friction: 5,
      useNativeDriver: true,
    }).start();
  }

  async function handleLogin() {
    if (!acceptedPolicies) {
      setError('Please read and accept the Privacy Policy and Terms of Service.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const auth = await authApi.login({ email, password });
      await setSession(auth);
      router.replace('/(tabs)/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <Animated.View
            style={[
              styles.logoWrapper,
              {
                opacity: logoOpacity,
                transform: [{ scale: logoScale }],
              },
            ]}
          >
            <Image
              source={require('../../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="ISOLI Logo"
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.header,
              {
                opacity: headerOpacity,
                transform: [{ translateY: headerTranslateY }],
              },
            ]}
          >
            <Text style={styles.brand}>ISOLI</Text>
            <Text style={styles.subtitle}>CLSU Lost &amp; Found Community</Text>
          </Animated.View>

          <Animated.View
            style={[
              styles.form,
              {
                opacity: formOpacity,
                transform: [{ translateY: formTranslateY }],
              },
            ]}
          >
            <TextInput
              style={[
                styles.input,
                focusedField === 'email' && styles.inputFocused,
              ]}
              placeholder="CLSU Institutional Email"
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              onFocus={() => setFocusedField('email')}
              onBlur={() => setFocusedField(null)}
            />

            <View
              style={[
                styles.passwordWrapper,
                focusedField === 'password' && styles.inputFocused,
              ]}
            >
              <TextInput
                style={styles.passwordInput}
                placeholder="Password"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
                secureTextEntry={!showPassword}
                value={password}
                onChangeText={setPassword}
                onFocus={() => setFocusedField('password')}
                onBlur={() => setFocusedField(null)}
              />
              <Pressable
                onPress={() => setShowPassword((prev) => !prev)}
                hitSlop={8}
                style={styles.toggleButton}
              >
                <Text style={styles.toggleText}>
                  {showPassword ? 'Hide' : 'Show'}
                </Text>
              </Pressable>
            </View>

            <View style={styles.consentRow}>
              <Pressable
                onPress={() => {
                  setAcceptedPolicies((prev) => !prev);
                  if (error) setError(null);
                }}
                hitSlop={8}
                style={styles.checkboxBtn}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: acceptedPolicies }}
              >
                <Ionicons
                  name={acceptedPolicies ? 'checkbox' : 'square-outline'}
                  size={20}
                  color={
                    acceptedPolicies
                      ? ISOLI_THEME.colors.primary
                      : ISOLI_THEME.colors.textMuted
                  }
                />
              </Pressable>
              <Text style={styles.consentText}>
                I have read and agree to the{' '}
                <Text
                  style={styles.consentLink}
                  onPress={() => router.push('/legal?doc=privacy')}
                >
                  Privacy Policy
                </Text>{' '}
                and{' '}
                <Text
                  style={styles.consentLink}
                  onPress={() => router.push('/legal?doc=terms')}
                >
                  Terms of Service
                </Text>
                .
              </Text>
            </View>

            {error && <Text style={styles.error}>{error}</Text>}

            <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
              <Pressable
                style={[
                  styles.button,
                  (!acceptedPolicies || submitting) && styles.buttonDisabled,
                ]}
                onPress={handleLogin}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                disabled={!acceptedPolicies || submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Sign In</Text>
                )}
              </Pressable>
            </Animated.View>

            <View style={styles.links}>
              <Link href="/(auth)/register" style={styles.link}>
                Create account
              </Link>
              <Text style={styles.linkDivider}>•</Text>
              <Link href="/(auth)/forgot-password" style={styles.link}>
                Forgot password?
              </Link>
            </View>
          </Animated.View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  keyboardView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ISOLI_THEME.spacing.lg,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  logoWrapper: {
    marginBottom: ISOLI_THEME.spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logo: {
    width: 128,
    height: 128,
  },
  header: {
    alignItems: 'center',
    marginBottom: ISOLI_THEME.spacing.xl,
  },
  brand: {
    fontFamily: FONT_MEDIUM,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: 1.5,
    color: ISOLI_THEME.colors.primary,
  },
  subtitle: {
    fontFamily: FONT_REGULAR,
    fontSize: 14,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 4,
  },
  form: {
    width: '100%',
  },
  input: {
    fontFamily: FONT_REGULAR,
    height: 50,
    borderWidth: 1.25,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    paddingHorizontal: 14,
    marginBottom: 12,
    fontSize: 15,
    color: ISOLI_THEME.colors.textPrimary,
    backgroundColor: ISOLI_THEME.colors.surface,
  },
  passwordWrapper: {
    height: 50,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1.25,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    paddingHorizontal: 14,
    marginBottom: 14,
    backgroundColor: ISOLI_THEME.colors.surface,
  },
  passwordInput: {
    flex: 1,
    fontFamily: FONT_REGULAR,
    fontSize: 15,
    color: ISOLI_THEME.colors.textPrimary,
  },
  inputFocused: {
    borderColor: ISOLI_THEME.colors.primary,
  },
  toggleButton: {
    paddingLeft: 10,
  },
  toggleText: {
    fontFamily: FONT_MEDIUM,
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 14,
    paddingHorizontal: 2,
  },
  checkboxBtn: {
    paddingTop: 1,
  },
  consentText: {
    flex: 1,
    fontFamily: FONT_REGULAR,
    fontSize: 12.5,
    lineHeight: 18,
    color: ISOLI_THEME.colors.textSecondary,
  },
  consentLink: {
    fontFamily: FONT_MEDIUM,
    color: ISOLI_THEME.colors.primary,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },
  error: {
    fontFamily: FONT_REGULAR,
    color: ISOLI_THEME.colors.danger,
    textAlign: 'center',
    marginBottom: 12,
    fontSize: 13,
  },
  button: {
    height: 50,
    backgroundColor: ISOLI_THEME.colors.primary,
    borderRadius: ISOLI_THEME.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: ISOLI_THEME.colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 8,
    elevation: 3,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    fontFamily: FONT_MEDIUM,
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.4,
  },
  links: {
    marginTop: 22,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
  },
  link: {
    fontFamily: FONT_MEDIUM,
    color: ISOLI_THEME.colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
  linkDivider: {
    color: ISOLI_THEME.colors.textMuted,
    fontSize: 12,
  },
});
