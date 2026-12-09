import { useMemo, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ClaimItem, type ClaimStatus } from '@isoli/shared';
import { ActionToast, type ToastState } from '../../components/ActionToast';
import { AnimatedPressableCard } from '../../components/AnimatedPressableCard';
import { BottomSheetModal } from '../../components/BottomSheetModal';
import { UserAvatar } from '../../components/BoringAvatar';
import { ReportCardSkeletonList } from '../../components/Skeleton';
import { claimsApi, messagesApi, resolveMediaUrl } from '../../services/api';
import { useAuth } from '../../stores/authStore';

function formatRelativeTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 1) return 'Now';
  if (diffMins < 60) return `${diffMins}m`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24 && date.getDate() === now.getDate()) {
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function formatStatusLabel(status: ClaimStatus): string {
  return status.charAt(0) + status.slice(1).toLowerCase();
}

function getClaimStatusColor(status: ClaimStatus): string {
  switch (status) {
    case 'ACCEPTED':
      return ISOLI_THEME.colors.primary;
    case 'COMPLETED':
      return ISOLI_THEME.colors.success;
    case 'PENDING':
      return ISOLI_THEME.colors.warning;
    case 'REJECTED':
    case 'WITHDRAWN':
      return ISOLI_THEME.colors.danger;
    default:
      return ISOLI_THEME.colors.textSecondary;
  }
}

export default function MessagesScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const [search, setSearch] = useState('');
  const [toast, setToast] = useState<ToastState | null>(null);
  const [pendingDelete, setPendingDelete] = useState<{
    claimId: string;
    otherName: string;
    itemName: string;
  } | null>(null);

  const deleteChatMutation = useMutation({
    mutationFn: (claimId: string) => messagesApi.deleteChat(claimId),
    onSuccess: () => {
      setPendingDelete(null);
      setToast({ id: Date.now(), message: 'Conversation deleted', variant: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['claims', 'mine'] });
      void queryClient.invalidateQueries({ queryKey: ['claims', 'received'] });
      void queryClient.invalidateQueries({ queryKey: ['unread-messages-count'] });
    },
    onError: (err) => {
      setPendingDelete(null);
      setToast({
        id: Date.now(),
        message: err instanceof Error ? err.message : 'Unable to delete conversation right now.',
        variant: 'error',
      });
    },
  });

  const mineQuery = useQuery({
    queryKey: ['claims', 'mine'],
    queryFn: () => claimsApi.listMine(),
    refetchInterval: 8000,
  });

  const receivedQuery = useQuery({
    queryKey: ['claims', 'received'],
    queryFn: () => claimsApi.listReceived(),
    refetchInterval: 8000,
  });

  const isLoading = mineQuery.isLoading || receivedQuery.isLoading;
  const isRefetching = mineQuery.isRefetching || receivedQuery.isRefetching;

  const conversations = useMemo(() => {
    const byId = new Map<string, ClaimItem>();
    for (const c of mineQuery.data?.claims || []) {
      byId.set(c.id, c);
    }
    for (const c of receivedQuery.data?.claims || []) {
      byId.set(c.id, c);
    }
    const q = search.trim().toLowerCase();
    return Array.from(byId.values())
      .filter((item) => {
        if (item.chatHidden) return false;
        if (!q) return true;
        const otherName =
          user?.id === item.report.authorId
            ? item.claimant.displayName
            : item.report.author.displayName;
        return (
          otherName.toLowerCase().includes(q) ||
          item.report.itemName.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aTime = new Date(a.lastMessage?.createdAt || a.updatedAt).getTime();
        const bTime = new Date(b.lastMessage?.createdAt || b.updatedAt).getTime();
        return bTime - aTime;
      });
  }, [mineQuery.data?.claims, receivedQuery.data?.claims, search, user?.id]);

  function renderConversation({ item, index }: { item: ClaimItem; index: number }) {
    const isOwner = user?.id === item.report.authorId;
    const otherPerson = isOwner ? item.claimant : item.report.author;
    const unread = item.unreadCount || 0;
    const hasUnread = unread > 0;
    const avatarUrl = resolveMediaUrl(otherPerson.profilePhotoUrl);
    const itemThumb = resolveMediaUrl(item.report.photoUrl);

    const initials = otherPerson.displayName
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();

    const timeLabel = formatRelativeTime(item.lastMessage?.createdAt || item.updatedAt);
    const previewText = item.lastMessage
      ? `${item.lastMessage.senderId === user?.id ? 'You: ' : ''}${item.lastMessage.content}`
      : isOwner
        ? 'Submitted an ownership claim'
        : 'You submitted a claim';

    return (
      <AnimatedPressableCard
        style={[styles.card, hasUnread && styles.cardUnread]}
        index={index}
        onPress={() => router.push(`/claims/${item.id}`)}
        onLongPress={() =>
          setPendingDelete({
            claimId: item.id,
            otherName: otherPerson.displayName,
            itemName: item.report.itemName,
          })
        }
      >
        <View style={styles.row}>
          <View style={styles.avatarWrap}>
            <UserAvatar
              seed={otherPerson.id}
              name={otherPerson.displayName}
              photoUrl={otherPerson.profilePhotoUrl}
              size={50}
            />
            {itemThumb && (
              <Image source={{ uri: itemThumb }} style={styles.miniItemThumb} />
            )}
          </View>

          <View style={styles.content}>
            <View style={styles.topRow}>
              <Text
                style={[styles.personName, hasUnread && styles.personNameUnread]}
                numberOfLines={1}
              >
                {otherPerson.displayName}
              </Text>
              <Text style={[styles.statusLabel, { color: getClaimStatusColor(item.status) }]}>
                {formatStatusLabel(item.status)}
              </Text>
            </View>

            <View style={styles.previewRow}>
              <Text
                style={[styles.previewText, hasUnread && styles.previewTextUnread]}
                numberOfLines={1}
              >
                {previewText}
              </Text>
              {hasUnread && (
                <View style={styles.unreadBadge}>
                  <Text style={styles.unreadBadgeText}>
                    {unread > 99 ? '99+' : unread}
                  </Text>
                </View>
              )}
            </View>

            <View style={styles.footerRow}>
              <Text style={styles.itemLabel} numberOfLines={1}>
                {item.report.itemName}
              </Text>
              <Text style={[styles.timeText, hasUnread && styles.timeTextUnread]}>
                {timeLabel}
              </Text>
            </View>
          </View>
        </View>
      </AnimatedPressableCard>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.searchWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={17} color={ISOLI_THEME.colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search chats by name or item..."
            placeholderTextColor={ISOLI_THEME.colors.textMuted}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <Ionicons
              name="close-circle"
              size={17}
              color={ISOLI_THEME.colors.textMuted}
              onPress={() => setSearch('')}
            />
          )}
        </View>
      </View>

      {isLoading ? (
        <ReportCardSkeletonList count={5} />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          renderItem={renderConversation}
          contentContainerStyle={styles.list}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void mineQuery.refetch();
                void receivedQuery.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.empty}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="chatbubbles-outline"
                  size={34}
                  color={ISOLI_THEME.colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>No messages yet</Text>
              <Text style={styles.emptyBody}>
                Claim conversations and handover chats will appear here.
              </Text>
            </View>
          }
        />
      )}

      <BottomSheetModal
        visible={Boolean(pendingDelete)}
        onClose={() => setPendingDelete(null)}
        disabled={deleteChatMutation.isPending}
      >
        <Text style={styles.sheetTitle} numberOfLines={1}>
          {pendingDelete?.otherName}
        </Text>
        <Text style={styles.sheetSub} numberOfLines={2}>
          Delete conversation about {pendingDelete?.itemName}? Past messages will be cleared for you.
        </Text>

        <Pressable
          disabled={deleteChatMutation.isPending}
          onPress={() => {
            if (pendingDelete) {
              deleteChatMutation.mutate(pendingDelete.claimId);
            }
          }}
          style={({ pressed }) => [
            styles.sheetDeleteBtn,
            pressed && styles.sheetBtnPressed,
            deleteChatMutation.isPending && styles.sheetBtnDisabled,
          ]}
        >
          {deleteChatMutation.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
              <Text style={styles.sheetDeleteText}>Delete Conversation</Text>
            </>
          )}
        </Pressable>

        <Pressable
          disabled={deleteChatMutation.isPending}
          onPress={() => setPendingDelete(null)}
          style={({ pressed }) => [
            styles.sheetCancelBtn,
            pressed && styles.sheetBtnPressed,
          ]}
        >
          <Text style={styles.sheetCancelText}>Cancel</Text>
        </Pressable>
      </BottomSheetModal>

      <ActionToast toast={toast} onHide={() => setToast(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  searchWrap: {
    backgroundColor: ISOLI_THEME.colors.surface,
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 40,
    backgroundColor: ISOLI_THEME.colors.background,
    borderRadius: 20,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: ISOLI_THEME.colors.textPrimary,
  },
  list: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 120,
    gap: 10,
  },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 16,
    padding: 13,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  cardUnread: {
    borderColor: ISOLI_THEME.colors.primary,
    backgroundColor: '#F3FAF6',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarWrap: {
    position: 'relative',
  },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
  },
  avatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarUnread: {
    borderWidth: 1.5,
    borderColor: ISOLI_THEME.colors.primary,
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
    color: ISOLI_THEME.colors.primary,
  },
  miniItemThumb: {
    position: 'absolute',
    bottom: -2,
    right: -2,
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  content: {
    flex: 1,
    gap: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  personName: {
    fontSize: 15,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
    flex: 1,
  },
  personNameUnread: {
    fontWeight: '800',
  },
  timeText: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
  },
  timeTextUnread: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  previewText: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    flex: 1,
  },
  previewTextUnread: {
    color: ISOLI_THEME.colors.textPrimary,
    fontWeight: '700',
  },
  unreadBadge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: ISOLI_THEME.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  unreadBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginTop: 2,
  },
  statusLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  itemLabel: {
    fontSize: 11,
    fontWeight: '500',
    color: ISOLI_THEME.colors.textMuted,
    flex: 1,
  },
  empty: {
    padding: 48,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textMuted,
    textAlign: 'center',
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
  },
  sheetCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: ISOLI_THEME.colors.border,
    alignSelf: 'center',
    marginBottom: 14,
  },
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
    marginTop: 4,
    marginBottom: 18,
    lineHeight: 18,
  },
  sheetDeleteBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  sheetDeleteText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  sheetCancelBtn: {
    height: 46,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    color: ISOLI_THEME.colors.textPrimary,
    fontSize: 15,
    fontWeight: '600',
  },
  sheetBtnPressed: {
    opacity: 0.88,
  },
  sheetBtnDisabled: {
    opacity: 0.65,
  },
});
