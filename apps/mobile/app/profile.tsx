import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';
import { UserAvatar } from '../components/BoringAvatar';
import { authApi } from '../services/api';
import { useAuth } from '../stores/authStore';

function getInitials(name?: string): string {
  if (!name) return 'IS';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatAccountStatus(status?: string): string {
  if (!status) return 'Member';
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { user, refreshProfile, signOut } = useAuth();
  const [editOpen, setEditOpen] = useState(false);
  const [displayName, setDisplayName] = useState(user?.displayName || '');
  const [error, setError] = useState<string | null>(null);
  const [toastVisible, setToastVisible] = useState(false);

  const sheetSlide = useRef(new Animated.Value(360)).current;
  const sheetBackdrop = useRef(new Animated.Value(0)).current;
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (editOpen) {
      sheetSlide.setValue(360);
      sheetBackdrop.setValue(0);
      Animated.parallel([
        Animated.timing(sheetBackdrop, {
          toValue: 1,
          duration: 210,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetSlide, {
          toValue: 0,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [editOpen, sheetBackdrop, sheetSlide]);

  function closeEditSheet() {
    Animated.parallel([
      Animated.timing(sheetBackdrop, {
        toValue: 0,
        duration: 200,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sheetSlide, {
        toValue: 360,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) setEditOpen(false);
    });
  }

  function showSavedToast() {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastAnim.stopAnimation();
    toastAnim.setValue(0);
    setToastVisible(true);
    Animated.timing(toastAnim, {
      toValue: 1,
      duration: 200,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();

    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastAnim, {
        toValue: 0,
        duration: 180,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) setToastVisible(false);
      });
    }, 2000);
  }

  const canSaveName =
    displayName.trim().length >= 2 && displayName.trim() !== (user?.displayName || '');

  const saveMutation = useMutation({
    mutationFn: () => authApi.updateMe({ displayName: displayName.trim() }),
    onSuccess: async () => {
      setError(null);
      await refreshProfile();
      closeEditSheet();
      showSavedToast();
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Update failed');
    },
  });

  function openEditSheet() {
    setDisplayName(user?.displayName || '');
    setError(null);
    setEditOpen(true);
  }

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/home');
    }
  }

  async function handleSignOut() {
    await signOut();
    router.replace('/(auth)/login');
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <Pressable onPress={handleBack} style={styles.iconAction} hitSlop={10}>
          <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.textPrimary} />
        </Pressable>
        <Text style={styles.topTitle}>Profile</Text>
        <Pressable
          onPress={() => router.push('/settings')}
          style={styles.iconAction}
          hitSlop={10}
          accessibilityLabel="Open Settings"
        >
          <Ionicons name="settings-outline" size={20} color={ISOLI_THEME.colors.textPrimary} />
        </Pressable>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.heroCard}>
          <View style={styles.heroBannerWrap}>
            <Image
              source={require('../assets/images/banner_1200x400.webp')}
              style={styles.heroBannerImg}
              resizeMode="cover"
            />
          </View>
          <View style={styles.heroBody}>
            <View style={styles.avatarRing}>
              <UserAvatar
                seed={user?.id || user?.email}
                name={user?.displayName}
                photoUrl={user?.profilePhotoUrl}
                size={76}
              />
            </View>

            <Pressable
              onPress={openEditSheet}
              style={styles.nameRow}
              hitSlop={8}
              accessibilityLabel="Edit Display Name"
            >
              <Text style={styles.userName} numberOfLines={1}>
                {user?.displayName?.trim() || user?.email?.split('@')[0] || 'ISOLI Member'}
              </Text>
              <View style={styles.pencilBtn}>
                <Ionicons
                  name="pencil-outline"
                  size={14}
                  color={ISOLI_THEME.colors.textSecondary}
                />
              </View>
            </Pressable>

            <Text style={styles.userEmail}>{user?.email}</Text>

            <View style={styles.metaRow}>
              <Text style={styles.verifiedText}>{formatAccountStatus(user?.status)}</Text>
              {user?.createdAt ? (
                <Text style={styles.joinedText}>
                  · Joined {new Date(user.createdAt).toLocaleDateString()}
                </Text>
              ) : null}
            </View>
          </View>
        </View>

        <View style={styles.groupCard}>
          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => router.push('/qr-tags')}
          >
            <View style={styles.menuIconTile}>
              <Ionicons name="qr-code-outline" size={18} color={ISOLI_THEME.colors.primary} />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>My QR</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>

          <View style={styles.hairline} />

          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => {
              void Linking.openURL('https://clsu.edu.ph/');
            }}
          >
            <View style={styles.menuIconLogoTile}>
              <Image
                source={require('../assets/images/logo.png')}
                style={styles.clsuLogoIcon}
                resizeMode="contain"
              />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>Visit CLSU Website</Text>
            </View>
            <Ionicons name="open-outline" size={16} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>
        </View>

        <Text style={styles.groupLabel}>Policies &amp; Support</Text>
        <View style={styles.groupCard}>
          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => router.push('/legal?doc=privacy')}
          >
            <View style={styles.menuIconMuted}>
              <Ionicons name="shield-checkmark-outline" size={18} color={ISOLI_THEME.colors.textPrimary} />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>

          <View style={styles.hairline} />

          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => router.push('/legal?doc=terms')}
          >
            <View style={styles.menuIconMuted}>
              <Ionicons name="document-text-outline" size={18} color={ISOLI_THEME.colors.textPrimary} />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>

          <View style={styles.hairline} />

          <Pressable
            style={({ pressed }) => [styles.menuRow, pressed && styles.menuRowPressed]}
            onPress={() => router.push('/legal?doc=guidelines')}
          >
            <View style={styles.menuIconMuted}>
              <Ionicons name="compass-outline" size={18} color={ISOLI_THEME.colors.textPrimary} />
            </View>
            <View style={styles.menuTextWrap}>
              <Text style={styles.menuTitle}>Safety &amp; Handover Guidelines</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>
        </View>

        <Pressable
          style={({ pressed }) => [styles.signOutRow, pressed && styles.menuRowPressed]}
          onPress={handleSignOut}
        >
          <Ionicons name="log-out-outline" size={18} color={ISOLI_THEME.colors.danger} />
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>
      </ScrollView>

      {/* Smooth Bottom Sheet for Editing Display Name */}
      <Modal
        visible={editOpen}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={() => {
          if (!saveMutation.isPending) closeEditSheet();
        }}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Animated.View style={[styles.sheetBackdrop, { opacity: sheetBackdrop }]}>
            <Pressable
              style={styles.backdropTap}
              onPress={() => {
                if (!saveMutation.isPending) closeEditSheet();
              }}
            />
          </Animated.View>

          <Animated.View
            style={[
              styles.sheetCard,
              {
                paddingBottom: Math.max(insets.bottom, 16) + 10,
                transform: [{ translateY: sheetSlide }],
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>Edit Display Name</Text>
            <Text style={styles.sheetSub}>
              This is the name shown on your reports and chats.
            </Text>

            <View style={styles.sheetInputWrap}>
              <TextInput
                style={styles.sheetInput}
                value={displayName}
                onChangeText={setDisplayName}
                placeholder="Enter your display name"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={() => {
                  if (canSaveName && !saveMutation.isPending) saveMutation.mutate();
                }}
              />
              {displayName.length > 0 && (
                <Pressable onPress={() => setDisplayName('')} hitSlop={8}>
                  <Ionicons name="close-circle" size={18} color={ISOLI_THEME.colors.textMuted} />
                </Pressable>
              )}
            </View>

            {error ? <Text style={styles.error}>{error}</Text> : null}

            <Pressable
              style={[
                styles.sheetPrimaryBtn,
                (!canSaveName || saveMutation.isPending) && styles.btnDisabled,
              ]}
              disabled={!canSaveName || saveMutation.isPending}
              onPress={() => saveMutation.mutate()}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.sheetPrimaryText}>Save Name</Text>
              )}
            </Pressable>

            <Pressable
              style={styles.sheetCancelBtn}
              disabled={saveMutation.isPending}
              onPress={closeEditSheet}
            >
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>

      {toastVisible && (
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
                    outputRange: [12, 0],
                  }),
                },
              ],
            },
          ]}
        >
          <View style={styles.toastCircle}>
            <Ionicons name="checkmark" size={15} color="#FFFFFF" />
          </View>
          <Text style={styles.toastText}>Name updated</Text>
        </Animated.View>
      )}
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
  iconAction: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  scrollContent: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 40,
  },
  heroCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 20,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    marginBottom: 22,
  },
  heroBannerWrap: {
    width: '100%',
    aspectRatio: 3,
    overflow: 'hidden',
    backgroundColor: ISOLI_THEME.colors.primaryLight,
  },
  heroBannerImg: {
    width: '100%',
    height: '100%',
  },
  heroBody: {
    paddingHorizontal: 18,
    paddingBottom: 18,
    alignItems: 'center',
  },
  avatarRing: {
    marginTop: -42,
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: ISOLI_THEME.colors.surface,
    padding: 3,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    marginBottom: 10,
  },
  avatarImg: {
    width: '100%',
    height: '100%',
    borderRadius: 39,
  },
  avatarFallback: {
    width: '100%',
    height: '100%',
    borderRadius: 39,
    backgroundColor: ISOLI_THEME.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarInitials: {
    fontSize: 24,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    maxWidth: '100%',
  },
  userName: {
    flexShrink: 1,
    fontSize: 20,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
    textAlign: 'center',
  },
  pencilBtn: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  userEmail: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 3,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 8,
  },
  verifiedText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
  },
  joinedText: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textMuted,
  },
  groupLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    color: ISOLI_THEME.colors.textMuted,
    marginBottom: 8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    overflow: 'hidden',
    marginBottom: 20,
  },
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
  },
  menuRowPressed: {
    backgroundColor: ISOLI_THEME.colors.background,
  },
  menuIconTile: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIconLogoTile: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clsuLogoIcon: {
    width: 34,
    height: 34,
  },
  menuIconMuted: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: ISOLI_THEME.colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuTextWrap: {
    flex: 1,
  },
  menuTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
  },
  hairline: {
    height: 1,
    backgroundColor: ISOLI_THEME.colors.border,
    marginLeft: 62,
  },
  signOutRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    backgroundColor: ISOLI_THEME.colors.surface,
  },
  signOutText: {
    color: ISOLI_THEME.colors.danger,
    fontWeight: '700',
    fontSize: 14,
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
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
  },
  backdropTap: {
    flex: 1,
  },
  sheetCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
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
    fontSize: 18,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  sheetSub: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 3,
    marginBottom: 14,
  },
  sheetInputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: ISOLI_THEME.colors.background,
    height: 46,
    gap: 8,
  },
  sheetInput: {
    flex: 1,
    fontSize: 15,
    color: ISOLI_THEME.colors.textPrimary,
  },
  error: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 12,
    marginTop: 8,
  },
  sheetPrimaryBtn: {
    marginTop: 16,
    height: 46,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.45,
  },
  sheetCancelBtn: {
    marginTop: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sheetCancelText: {
    fontSize: 14,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  toastWrap: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    backgroundColor: '#0F172A',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 9999,
  },
  toastCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#16A34A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },
});
