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

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [step, setStep] = useState<'request' | 'reset'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<'email' | 'otp' | 'password' | null>(
    null
  );
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const hasMinLen = newPassword.length >= 8;
  const hasCase = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
  const hasDigit = /\d/.test(newPassword);
  const strengthScore = [hasMinLen, hasCase, hasDigit].filter(Boolean).length;
  const strengthPercent = newPassword.length === 0 ? 0 : (strengthScore / 3) * 100 || 18;
  const strengthColor =
    strengthScore >= 3
      ? '#16A34A'
      : strengthScore === 2
      ? '#D97706'
      : '#DC2626';
  const strengthLabel =
    newPassword.length === 0
      ? '8+ chars, upper, lower & number'
      : strengthScore >= 3
      ? 'Strong'
      : strengthScore === 2
      ? 'Fair'
      : 'Weak';

  async function handleRequestReset() {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await authApi.forgotPassword({ email: email.trim() });
      setMessage(res.message);
      setStep('reset');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmReset() {
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await authApi.resetPassword({
        email: email.trim(),
        otp: otp.trim(),
        newPassword,
      });
      setMessage(res.message);
      router.replace('/(auth)/login');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset failed');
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
              <Text style={styles.brand}>Reset Password</Text>
              <Text style={styles.subtitle}>
                {step === 'request'
                  ? 'Enter your CLSU email to receive a 6-digit reset code'
                  : 'Enter the code sent to your email and set a new password'}
              </Text>
            </View>

            <View style={styles.form}>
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
                editable={step === 'request'}
              />

              {step === 'reset' && (
                <>
                  <TextInput
                    style={[
                      styles.input,
                      focusedField === 'otp' && styles.inputFocused,
                    ]}
                    placeholder="6-digit reset code"
                    placeholderTextColor={ISOLI_THEME.colors.textMuted}
                    keyboardType="number-pad"
                    maxLength={6}
                    value={otp}
                    onChangeText={setOtp}
                    onFocus={() => setFocusedField('otp')}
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
                      placeholder="New Password"
                      placeholderTextColor={ISOLI_THEME.colors.textMuted}
                      secureTextEntry={!showPassword}
                      value={newPassword}
                      onChangeText={setNewPassword}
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
                          newPassword.length > 0 && {
                            color: strengthColor,
                            fontWeight: '600',
                          },
                        ]}
                      >
                        {strengthLabel}
                      </Text>
                    </View>
                  </View>
                </>
              )}

              {error ? <Text style={styles.error}>{error}</Text> : null}
              {message ? <Text style={styles.success}>{message}</Text> : null}

              <Pressable
                style={[styles.button, submitting && styles.buttonDisabled]}
                onPress={step === 'request' ? handleRequestReset : handleConfirmReset}
                disabled={submitting}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.buttonText}>
                    {step === 'request' ? 'Send Reset Code' : 'Confirm New Password'}
                  </Text>
                )}
              </Pressable>

              <View style={styles.links}>
                <Link href="/(auth)/login" style={styles.link}>
                  Back to Sign In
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
  success: {
    fontFamily: FONT_REGULAR,
    color: ISOLI_THEME.colors.success,
    textAlign: 'center',
    marginBottom: 12,
    fontSize: 13,
    fontWeight: '600',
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
    alignItems: 'center',
  },
  link: {
    fontFamily: FONT_MEDIUM,
    color: ISOLI_THEME.colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
});
