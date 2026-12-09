import { useEffect, useRef, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { io, type Socket } from 'socket.io-client';
import { Ionicons } from '@expo/vector-icons';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME, type MessageItem } from '@isoli/shared';
import { HandoverPanel } from '../../components/HandoverPanel';
import { ClaimChatSkeleton } from '../../components/Skeleton';
import { TypingDots } from '../../components/TypingDots';
import {
  claimsApi,
  getAccessToken,
  messagesApi,
  SERVER_ORIGIN,
} from '../../services/api';
import { useAuth } from '../../stores/authStore';

export default function ClaimChatScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const claimId = String(id);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [draft, setDraft] = useState('');
  const [detailsExpanded, setDetailsExpanded] = useState(true);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [androidExtraPad, setAndroidExtraPad] = useState(0);
  const [otherTyping, setOtherTyping] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const socketRef = useRef<Socket | null>(null);
  const listRef = useRef<FlatList<MessageItem>>(null);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const baseHeightRef = useRef<number>(0);
  const currentHeightRef = useRef<number>(0);

  const claimQuery = useQuery({
    queryKey: ['claim', claimId],
    queryFn: () => claimsApi.getById(claimId),
    enabled: Boolean(id),
    refetchInterval: 5000,
  });

  const messagesQuery = useQuery({
    queryKey: ['claim-messages', claimId],
    queryFn: () => messagesApi.list(claimId),
    enabled: Boolean(id),
  });

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        setKeyboardOpen(true);
        if (Platform.OS === 'android') {
          setTimeout(() => {
            const didResize =
              baseHeightRef.current > 0 &&
              currentHeightRef.current < baseHeightRef.current - 100;
            setAndroidExtraPad(didResize ? 0 : e.endCoordinates.height);
            listRef.current?.scrollToEnd({ animated: true });
          }, 80);
        } else {
          setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 120);
        }
      }
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        setKeyboardOpen(false);
        setAndroidExtraPad(0);
      }
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (messagesQuery.data?.messages) {
      setMessages(messagesQuery.data.messages);
      void messagesApi
        .markRead(claimId)
        .then(() => queryClient.invalidateQueries({ queryKey: ['unread-messages-count'] }))
        .catch(() => undefined);
    }
  }, [claimId, messagesQuery.data, queryClient]);

  useEffect(() => {
    let active = true;
    (async () => {
      const token = await getAccessToken();
      if (!token || !active) return;

      const socket = io(SERVER_ORIGIN, {
        auth: { token },
        transports: ['websocket', 'polling'],
      });
      socketRef.current = socket;

      socket.on('connect', () => {
        socket.emit('claim:join', claimId);
      });

      socket.on('message:new', (msg: MessageItem) => {
        setMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg]));
        setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
        if (msg.senderId !== user?.id) {
          void messagesApi
            .markRead(claimId)
            .then(() => queryClient.invalidateQueries({ queryKey: ['unread-messages-count'] }))
            .catch(() => undefined);
        }
      });

      socket.on('messages:read', (evt: { claimId: string; readerId: string; readAt: string }) => {
        if (evt.readerId !== user?.id) {
          setMessages((prev) =>
            prev.map((m) => (m.senderId === user?.id && !m.readAt ? { ...m, readAt: evt.readAt } : m))
          );
        }
      });

      socket.on('typing:update', (evt: { claimId: string; userId: string; isTyping: boolean }) => {
        if (evt.claimId === claimId && evt.userId !== user?.id) {
          setOtherTyping(evt.isTyping);
          if (evt.isTyping) {
            setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
          }
        }
      });

      socket.on('claim:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['claim', claimId] });
        queryClient.invalidateQueries({ queryKey: ['claims'] });
      });

      socket.on('handover:updated', () => {
        queryClient.invalidateQueries({ queryKey: ['handover', claimId] });
        queryClient.invalidateQueries({ queryKey: ['claim', claimId] });
        queryClient.invalidateQueries({ queryKey: ['reports'] });
      });
    })();

    return () => {
      active = false;
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      socketRef.current?.emit('typing:stop', claimId);
      socketRef.current?.emit('claim:leave', claimId);
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, [claimId, user?.id]);

  const respondMutation = useMutation({
    mutationFn: (decision: 'ACCEPTED' | 'REJECTED') =>
      claimsApi.respond(claimId, { decision }),
    onSuccess: (res) => {
      setActionError(null);
      queryClient.setQueryData(['claim', claimId], { claim: res.claim });
      queryClient.invalidateQueries({ queryKey: ['claim', claimId] });
      queryClient.invalidateQueries({ queryKey: ['claims'] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to respond to claim');
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: () => claimsApi.withdraw(claimId),
    onSuccess: (res) => {
      setActionError(null);
      queryClient.setQueryData(['claim', claimId], { claim: res.claim });
      queryClient.invalidateQueries({ queryKey: ['claim', claimId] });
      queryClient.invalidateQueries({ queryKey: ['claims'] });
    },
    onError: (err) => {
      setActionError(err instanceof Error ? err.message : 'Unable to withdraw claim');
    },
  });

  function handleDraftChange(text: string) {
    setDraft(text);
    if (!socketRef.current) return;
    if (text.trim().length > 0) {
      socketRef.current.emit('typing:start', claimId);
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit('typing:stop', claimId);
      }, 2000);
    } else {
      socketRef.current.emit('typing:stop', claimId);
    }
  }

  const sendMutation = useMutation({
    mutationFn: (text: string) => messagesApi.send(claimId, text),
    onSuccess: (res) => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
      socketRef.current?.emit('typing:stop', claimId);
      setMessages((prev) =>
        prev.some((m) => m.id === res.message.id) ? prev : [...prev, res.message]
      );
      setDraft('');
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80);
    },
  });

  if (claimQuery.isLoading) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
        <ClaimChatSkeleton />
      </SafeAreaView>
    );
  }

  const claim = claimQuery.data?.claim;
  if (!claim) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text>Claim not found.</Text>
      </SafeAreaView>
    );
  }

  const isReportOwner = user?.id === claim.report.authorId;
  const chatClosed = claim.status === 'REJECTED' || claim.status === 'WITHDRAWN';
  const showFullHeader = detailsExpanded;

  return (
    <SafeAreaView
      style={styles.container}
      edges={['left', 'right']}
      onLayout={(e) => {
        const h = e.nativeEvent.layout.height;
        currentHeightRef.current = h;
        if (!keyboardOpen && h > baseHeightRef.current) {
          baseHeightRef.current = h;
        }
      }}
    >
      <KeyboardAvoidingView
        style={[
          styles.flex,
          Platform.OS === 'android' && androidExtraPad > 0
            ? { paddingBottom: androidExtraPad }
            : undefined,
        ]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
          <Pressable onPress={() => router.back()} style={styles.backRow} hitSlop={10}>
            <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.primary} />
          </Pressable>

          <View style={styles.topBarCenter}>
            <Text style={styles.itemTitle} numberOfLines={1}>
              {claim.report.itemName}
            </Text>
            <Text
              style={[
                styles.statusSub,
                {
                  color:
                    claim.status === 'COMPLETED'
                      ? ISOLI_THEME.colors.success
                      : claim.status === 'PENDING'
                      ? ISOLI_THEME.colors.warning
                      : claim.status === 'REJECTED' || claim.status === 'WITHDRAWN'
                      ? ISOLI_THEME.colors.danger
                      : ISOLI_THEME.colors.primary,
                },
              ]}
            >
              {claim.status.charAt(0) + claim.status.slice(1).toLowerCase()}
            </Text>
          </View>

          <Pressable
            style={styles.toggleDetailsBtn}
            onPress={() => {
              Keyboard.dismiss();
              setDetailsExpanded((prev) => !prev);
            }}
            hitSlop={8}
          >
            <Text style={styles.toggleDetailsText}>
              {showFullHeader ? 'Hide Info' : 'Info'}
            </Text>
            <Ionicons
              name={showFullHeader ? 'chevron-up' : 'chevron-down'}
              size={14}
              color={ISOLI_THEME.colors.primary}
            />
          </Pressable>
        </View>

        {showFullHeader && (
          <View>
            <View style={styles.detailsCard}>
              <Text style={styles.proofLabel}>Private Details:</Text>
              <Text style={styles.proofText}>{claim.proofDescription}</Text>

              {isReportOwner && claim.status === 'PENDING' && (
                <View style={styles.actionRow}>
                  <Pressable
                    style={[styles.actionBtn, styles.acceptBtn]}
                    onPress={() => {
                      setActionError(null);
                      respondMutation.mutate('ACCEPTED');
                    }}
                    disabled={respondMutation.isPending}
                  >
                    <Text style={styles.actionBtnText}>
                      {respondMutation.isPending ? 'Accepting...' : 'Accept Claim'}
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.actionBtn, styles.rejectBtn]}
                    onPress={() => {
                      setActionError(null);
                      respondMutation.mutate('REJECTED');
                    }}
                    disabled={respondMutation.isPending}
                  >
                    <Text style={styles.rejectBtnText}>Reject</Text>
                  </Pressable>
                </View>
              )}

              {actionError && <Text style={styles.actionErrorText}>{actionError}</Text>}

              {!isReportOwner && claim.status === 'PENDING' && (
                <Pressable
                  style={styles.withdrawBtn}
                  onPress={() => withdrawMutation.mutate()}
                  disabled={withdrawMutation.isPending}
                >
                  <Text style={styles.rejectBtnText}>
                    {withdrawMutation.isPending ? 'Withdrawing...' : 'Withdraw Claim'}
                  </Text>
                </Pressable>
              )}
            </View>

            {(claim.status === 'ACCEPTED' || claim.status === 'COMPLETED') && (
              <HandoverPanel claim={claim} isReportOwner={isReportOwner} />
            )}
          </View>
        )}

        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.chatList}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          renderItem={({ item }) => {
            const isMine = item.senderId === user?.id;
            return (
              <View style={[styles.bubble, isMine ? styles.bubbleMine : styles.bubbleOther]}>
                <Text style={[styles.bubbleText, isMine && styles.bubbleTextMine]}>
                  {item.content}
                </Text>
                <Text style={[styles.bubbleTime, isMine && styles.bubbleTimeMine]}>
                  {new Date(item.createdAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                  {isMine && item.readAt ? ' • Read' : ''}
                </Text>
              </View>
            );
          }}
          ListFooterComponent={otherTyping ? <TypingDots /> : undefined}
          ListEmptyComponent={
            <View style={styles.emptyChat}>
              <Text style={styles.emptyChatText}>
                Private messaging is open. Coordinate verification details securely here.
              </Text>
            </View>
          }
        />

        {!chatClosed && (
          <View
            style={[
              styles.composerRow,
              { paddingBottom: keyboardOpen ? 10 : Math.max(insets.bottom, 12) },
            ]}
          >
            <TextInput
              style={styles.composerInput}
              placeholder="Write a private message..."
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              value={draft}
              onChangeText={handleDraftChange}
              onFocus={() => setDetailsExpanded(false)}
            />
            <Pressable
              style={[styles.sendBtn, !draft.trim() && styles.sendBtnDisabled]}
              onPress={() => {
                if (draft.trim()) {
                  sendMutation.mutate(draft.trim());
                }
              }}
              disabled={sendMutation.isPending || !draft.trim()}
            >
              <Ionicons name="send" size={18} color="#FFFFFF" />
            </Pressable>
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: ISOLI_THEME.colors.background },
  flex: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: ISOLI_THEME.colors.surface,
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
    zIndex: 10,
  },
  backRow: { padding: 4 },
  topBarCenter: { flex: 1 },
  itemTitle: { fontSize: 16, fontWeight: '700', color: ISOLI_THEME.colors.textPrimary },
  statusSub: {
    fontSize: 11,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  toggleDetailsBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  toggleDetailsText: {
    fontSize: 11,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  detailsCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  proofLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textMuted,
  },
  proofText: { fontSize: 13, color: ISOLI_THEME.colors.textSecondary, marginTop: 2 },
  actionRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  actionBtn: { flex: 1, paddingVertical: 10, borderRadius: 8, alignItems: 'center' },
  acceptBtn: { backgroundColor: ISOLI_THEME.colors.primary },
  rejectBtn: { borderWidth: 1, borderColor: ISOLI_THEME.colors.danger },
  withdrawBtn: {
    width: '100%',
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.danger,
    alignItems: 'center',
    marginTop: 10,
  },
  actionBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  rejectBtnText: { color: ISOLI_THEME.colors.danger, fontWeight: '700', fontSize: 13 },
  actionErrorText: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 12,
    marginTop: 8,
  },
  chatList: { padding: ISOLI_THEME.spacing.md, gap: 10, flexGrow: 1 },
  bubble: {
    maxWidth: '78%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  bubbleMine: {
    alignSelf: 'flex-end',
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  bubbleOther: {
    alignSelf: 'flex-start',
    backgroundColor: ISOLI_THEME.colors.surface,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  bubbleText: { fontSize: 14, color: ISOLI_THEME.colors.textPrimary },
  bubbleTextMine: { color: '#FFFFFF' },
  bubbleTime: { fontSize: 10, color: ISOLI_THEME.colors.textMuted, marginTop: 4 },
  bubbleTimeMine: { color: 'rgba(255, 255, 255, 0.8)' },
  emptyChat: { padding: 24, alignItems: 'center' },
  emptyChatText: { fontSize: 12, color: ISOLI_THEME.colors.textMuted, textAlign: 'center' },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: ISOLI_THEME.colors.border,
  },
  composerInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: 22,
    paddingHorizontal: 16,
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: ISOLI_THEME.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.5,
  },
});
