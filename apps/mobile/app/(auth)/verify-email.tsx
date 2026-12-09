import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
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
import { useAuth } from '../../stores/authStore';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const { setSession } = useAuth();
  const [email, setEmail] = useState(params.email || '');
  const [otp, setOtp] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleVerify() {
    setError(null);
    setStatusMessage(null);
    setSubmitting(true);
    try {
      const auth = await authApi.verifyEmail({ email, otp });
      await setSession(auth);
      router.replace('/(tabs)/home');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError(null);
    setStatusMessage(null);
    try {
      const res = await authApi.resendOtp({ email });
      setStatusMessage(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code');
    }
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
        <Text style={styles.title}>Verify Your Email</Text>
        <Text style={styles.subtitle}>
          Enter the 6-digit verification code sent to your CLSU email.
        </Text>

        <TextInput
          style={styles.input}
          placeholder="CLSU Email"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="6-digit verification code"
          keyboardType="number-pad"
          maxLength={6}
          value={otp}
          onChangeText={setOtp}
        />

        {error && <Text style={styles.error}>{error}</Text>}
        {statusMessage && <Text style={styles.success}>{statusMessage}</Text>}

        <Pressable
          style={[styles.button, submitting && styles.buttonDisabled]}
          onPress={handleVerify}
          disabled={submitting}
        >
          <Text style={styles.buttonText}>{submitting ? 'Verifying...' : 'Verify Email'}</Text>
        </Pressable>

            <Pressable onPress={handleResend} style={styles.resendButton}>
              <Text style={styles.resendText}>Resend Verification Code</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: ISOLI_THEME.spacing.lg,
  },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: ISOLI_THEME.spacing.lg,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  title: {
    fontSize: 22,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    marginBottom: ISOLI_THEME.spacing.md,
  },
  input: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 12,
    marginBottom: 12,
    fontSize: 15,
  },
  error: {
    color: ISOLI_THEME.colors.danger,
    marginBottom: 12,
    fontSize: 13,
  },
  success: {
    color: ISOLI_THEME.colors.success,
    marginBottom: 12,
    fontSize: 13,
  },
  button: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingVertical: 14,
    borderRadius: ISOLI_THEME.radius.md,
    alignItems: 'center',
  },
  buttonDisabled: {
    opacity: 0.6,
  },
  buttonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  resendButton: {
    marginTop: 14,
    alignItems: 'center',
  },
  resendText: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '600',
    fontSize: 13,
  },
});
