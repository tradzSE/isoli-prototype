import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME, type NotificationItem } from '@isoli/shared';
import { ActionToast, type ToastState } from '../components/ActionToast';
import { AnimatedPressableCard } from '../components/AnimatedPressableCard';
import { BottomSheetModal } from '../components/BottomSheetModal';
import { ReportCardSkeletonList } from '../components/Skeleton';
import { notificationsApi } from '../services/api';

export default function NotificationsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const { data, isLoading, isRefetching, refetch } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
    refetchInterval: 5000,
  });

  const markAllMutation = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const deleteAllMutation = useMutation({
    mutationFn: () => notificationsApi.deleteAll(),
    onSuccess: () => {
      setConfirmClearOpen(false);
      setToast({ id: Date.now(), message: 'All notifications cleared', variant: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => {
      setConfirmClearOpen(false);
      setToast({
        id: Date.now(),
        message: err instanceof Error ? err.message : 'Unable to delete notifications.',
        variant: 'error',
      });
    },
  });

  async function handleOpenNotification(item: NotificationItem) {
    if (!item.readAt) {
      await notificationsApi.markRead(item.id).catch(() => undefined);
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
    }
    if (item.referenceType === 'Claim' && item.referenceId) {
      router.push(`/claims/${item.referenceId}`);
    } else if (item.referenceType === 'Report' && item.referenceId) {
      router.push(`/reports/${item.referenceId}`);
    }
  }

  const items = data?.items || [];

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={8}>
          <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.textPrimary} />
          <Text style={styles.headerTitle}>Notifications</Text>
        </Pressable>

        <View style={styles.headerActions}>
          {(data?.unreadCount || 0) > 0 && (
            <Pressable onPress={() => markAllMutation.mutate()} hitSlop={8}>
              <Text style={styles.markAllText}>Mark all read</Text>
            </Pressable>
          )}
          {items.length > 0 && (
            <Pressable onPress={() => setConfirmClearOpen(true)} hitSlop={8}>
              <Text style={styles.clearAllText}>Delete all</Text>
            </Pressable>
          )}
        </View>
      </View>

      {isLoading ? (
        <ReportCardSkeletonList count={4} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          renderItem={({ item, index }) => (
            <AnimatedPressableCard
              index={index}
              style={[styles.card, !item.readAt && styles.cardUnread]}
              onPress={() => {
                void handleOpenNotification(item);
              }}
            >
              <View style={styles.cardTop}>
                <Text style={styles.title}>{item.title}</Text>
                {!item.readAt && <View style={styles.unreadDot} />}
              </View>
              <Text style={styles.body}>{item.body}</Text>
              <Text style={styles.time}>
                {new Date(item.createdAt).toLocaleString()}
              </Text>
            </AnimatedPressableCard>
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Ionicons
                name="notifications-off-outline"
                size={36}
                color={ISOLI_THEME.colors.textMuted}
              />
              <Text style={styles.emptyText}>No notifications yet.</Text>
            </View>
          }
        />
      )}

      <BottomSheetModal
        visible={confirmClearOpen}
        onClose={() => setConfirmClearOpen(false)}
        disabled={deleteAllMutation.isPending}
      >
        <Text style={styles.sheetTitle}>Delete All Notifications</Text>
        <Text style={styles.sheetSub}>
          Clear your entire notifications history? This cannot be undone.
        </Text>

        <Pressable
          disabled={deleteAllMutation.isPending}
          onPress={() => deleteAllMutation.mutate()}
          style={[styles.deleteBtn, deleteAllMutation.isPending && styles.btnDisabled]}
        >
          {deleteAllMutation.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
              <Text style={styles.deleteBtnText}>Delete All</Text>
            </>
          )}
        </Pressable>

        <Pressable
          disabled={deleteAllMutation.isPending}
          onPress={() => setConfirmClearOpen(false)}
          style={styles.cancelBtn}
        >
          <Text style={styles.cancelBtnText}>Cancel</Text>
        </Pressable>
      </BottomSheetModal>

      <ActionToast toast={toast} onHide={() => setToast(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ISOLI_THEME.colors.background },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingVertical: 14,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 17, fontWeight: '700', color: ISOLI_THEME.colors.textPrimary },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  markAllText: { fontSize: 13, fontWeight: '600', color: ISOLI_THEME.colors.primary },
  clearAllText: { fontSize: 13, fontWeight: '600', color: ISOLI_THEME.colors.danger },
  list: { padding: ISOLI_THEME.spacing.md, gap: 10 },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  cardUnread: {
    borderColor: ISOLI_THEME.colors.primary,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
  },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 14, fontWeight: '700', color: ISOLI_THEME.colors.textPrimary },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  body: { fontSize: 13, color: ISOLI_THEME.colors.textSecondary, marginTop: 4 },
  time: { fontSize: 11, color: ISOLI_THEME.colors.textMuted, marginTop: 6 },
  empty: { padding: 48, alignItems: 'center', gap: 8 },
  emptyText: { fontSize: 14, color: ISOLI_THEME.colors.textMuted },
  sheetTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    textAlign: 'center',
  },
  sheetSub: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 18,
    lineHeight: 18,
  },
  deleteBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  deleteBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  btnDisabled: { opacity: 0.65 },
  cancelBtn: {
    height: 44,
    marginTop: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
});
