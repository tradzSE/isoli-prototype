import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';
import { notificationsApi } from '../services/api';

export default function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [emailEnabled, setEmailEnabled] = useState(true);
  const [pushEnabled, setPushEnabled] = useState(true);

  const notificationsQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
  });

  const prefsMutation = useMutation({
    mutationFn: (payload: {
      emailNotificationsEnabled?: boolean;
      pushNotificationsEnabled?: boolean;
    }) => notificationsApi.updatePreferences(payload),
  });

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/profile');
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <Pressable onPress={handleBack} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.primary} />
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.topTitle}>Settings</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Notifications &amp; Alerts</Text>

          <Pressable
            style={styles.notifButton}
            onPress={() => router.push('/notifications')}
          >
            <View style={styles.notifRow}>
              <Ionicons
                name="notifications-outline"
                size={19}
                color={ISOLI_THEME.colors.primary}
              />
              <Text style={styles.notifText}>View Notifications</Text>
            </View>
            <View style={styles.notifRight}>
              {(notificationsQuery.data?.unreadCount || 0) > 0 && (
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {notificationsQuery.data?.unreadCount}
                  </Text>
                </View>
              )}
              <Ionicons
                name="chevron-forward"
                size={16}
                color={ISOLI_THEME.colors.primary}
              />
            </View>
          </Pressable>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>Push Notifications</Text>
              <Text style={styles.prefHint}>Claims, messages &amp; handover alerts</Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={(val) => {
                setPushEnabled(val);
                prefsMutation.mutate({ pushNotificationsEnabled: val });
              }}
              trackColor={{ true: ISOLI_THEME.colors.primary }}
            />
          </View>

          <View style={styles.prefRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.prefLabel}>Email Updates</Text>
              <Text style={styles.prefHint}>Important claim &amp; recovery updates</Text>
            </View>
            <Switch
              value={emailEnabled}
              onValueChange={(val) => {
                setEmailEnabled(val);
                prefsMutation.mutate({ emailNotificationsEnabled: val });
              }}
              trackColor={{ true: ISOLI_THEME.colors.primary }}
            />
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingBottom: 12,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    width: 60,
  },
  backText: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  scrollContent: {
    padding: ISOLI_THEME.spacing.md,
  },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: ISOLI_THEME.spacing.md,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 10,
  },
  notifButton: {
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: ISOLI_THEME.radius.md,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  notifRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  notifText: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  badge: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  prefRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: ISOLI_THEME.colors.surfaceMuted,
  },
  prefLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
  },
  prefHint: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
    marginTop: 2,
  },
});
