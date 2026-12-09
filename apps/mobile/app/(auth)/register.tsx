import { useState } from 'react';
import { Link, useRouter } from 'expo-router';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';
import { authApi } from '../../services/api';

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

export default function RegisterScreen() {
  const router = useRouter();
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'name' | 'email' | 'password' | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasMinLen = password.length >= 8;
  const hasCase = /[a-z]/.test(password) && /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const strengthScore = [hasMinLen, hasCase, hasDigit].filter(Boolean).length;
  const strengthPercent = password.length === 0 ? 0 : (strengthScore / 3) * 100 || 18;
  const strengthColor =
    strengthScore >= 3
      ? '#16A34A'
      : strengthScore === 2
      ? '#D97706'
      : '#DC2626';
  const strengthLabel =
    password.length === 0
      ? '8+ chars, upper, lower & number'
      : strengthScore >= 3
      ? 'Strong'
      : strengthScore === 2
      ? 'Fair'
      : 'Weak';

  async function handleRegister() {
    setError(null);
    setSubmitting(true);
    try {
      const res = await authApi.register({
        displayName: displayName.trim(),
        email: email.trim(),
        password,
      });
      router.push({ pathname: '/(auth)/verify-email', params: { email: res.email } });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.container}>
            <Image
              source={require('../../assets/images/logo.png')}
              style={styles.logo}
              resizeMode="contain"
              accessibilityLabel="ISOLI Logo"
            />

            <View style={styles.header}>
              <Text style={styles.brand}>Create Account</Text>
              <Text style={styles.subtitle}>
                Use your official CLSU institutional email
              </Text>
            </View>

            <View style={styles.form}>
              <TextInput
                style={[
                  styles.input,
                  focusedField === 'name' && styles.inputFocused,
                ]}
                placeholder="Display Name"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
                value={displayName}
                onChangeText={setDisplayName}
                onFocus={() => setFocusedField('name')}
                onBlur={() => setFocusedField(null)}
              />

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

              <View style={styles.strengthWrap}>
                <View style={styles.strengthTrack}>
                  <View
                    style={[
                      styles.strengthFill,
                      {
                        width: `${strengthPercent}%`,
                        backgroundColor: strengthColor,
                      },
                    ]}
                  />
                </View>
                <View style={styles.strengthMetaRow}>
                  <Text
                    style={[
                      styles.strengthLabel,
                      password.length > 0 && { color: strengthColor, fontWeight: '600' },
                    ]}
                  >
                    {strengthLabel}
                  </Text>
                </View>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}

              <Pressable
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={handleRegister}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>Create Account</Text>
                )}
              </Pressable>

              <View style={styles.links}>
                <Text style={styles.linkMuted}>Already have an account?</Text>
                <Link href="/(auth)/login" style={styles.link}>
                  Sign In
                </Link>
              </View>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: ISOLI_THEME.spacing.lg,
    paddingVertical: 24,
  },
  container: {
    width: '100%',
    maxWidth: 380,
    alignItems: 'center',
  },
  logo: {
    width: 88,
    height: 88,
    marginBottom: 12,
  },
  header: {
    alignItems: 'center',
    marginBottom: 24,
  },
  brand: {
    fontFamily: FONT_MEDIUM,
    fontSize: 26,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
  },
  subtitle: {
    fontFamily: FONT_REGULAR,
    fontSize: 13.5,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 4,
    textAlign: 'center',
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
    marginBottom: 10,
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
  strengthWrap: {
    marginBottom: 16,
    gap: 5,
  },
  strengthTrack: {
    height: 5,
    borderRadius: 9999,
    backgroundColor: ISOLI_THEME.colors.border,
    overflow: 'hidden',
  },
  strengthFill: {
    height: '100%',
    borderRadius: 9999,
  },
  strengthMetaRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  strengthLabel: {
    fontFamily: FONT_REGULAR,
    fontSize: 11.5,
    color: ISOLI_THEME.colors.textMuted,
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
    gap: 6,
  },
  linkMuted: {
    fontFamily: FONT_REGULAR,
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
  },
  link: {
    fontFamily: FONT_MEDIUM,
    color: ISOLI_THEME.colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
});
