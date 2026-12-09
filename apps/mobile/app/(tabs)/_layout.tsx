import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAudioPlayer } from 'expo-audio';
import {
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME } from '@isoli/shared';
import { UserAvatar } from '../../components/BoringAvatar';
import { messagesApi, notificationsApi } from '../../services/api';
import { useAuth } from '../../stores/authStore';

type IoniconName = keyof typeof Ionicons.glyphMap;
type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const TAB_CONFIG: Record<string, { label: string; active: IoniconName; inactive: IoniconName }> = {
  home: { label: 'Discover', active: 'compass', inactive: 'compass-outline' },
  map: { label: 'Map', active: 'map', inactive: 'map-outline' },
  post: { label: 'Post', active: 'add', inactive: 'add' },
  'my-reports': { label: 'Activity', active: 'layers', inactive: 'layers-outline' },
  messages: { label: 'Inbox', active: 'chatbubble-ellipses', inactive: 'chatbubble-ellipses-outline' },
};

function HeaderAvatarButton() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: notifData } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsApi.list(),
    refetchInterval: 6000,
  });
  const hasUnreadNotif = (notifData?.unreadCount || 0) > 0;

  const initials = (user?.displayName || 'IS')
    .trim()
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <View style={styles.headerRightRow}>
      <Pressable
        onPress={() => router.push('/scan-qr')}
        hitSlop={8}
        style={styles.headerIconBtn}
        accessibilityLabel="Scan Item QR"
      >
        <Ionicons name="qr-code-outline" size={19} color={ISOLI_THEME.colors.primary} />
      </Pressable>

      <Pressable
        onPress={() => router.push('/notifications')}
        hitSlop={8}
        style={styles.headerIconBtn}
        accessibilityLabel="Notifications"
      >
        <Ionicons name="notifications-outline" size={19} color={ISOLI_THEME.colors.textPrimary} />
        {hasUnreadNotif && <View style={styles.headerNotifDot} />}
      </Pressable>

      <Pressable
        onPress={() => router.push('/profile')}
        hitSlop={8}
        style={styles.headerAvatarBtn}
        accessibilityLabel="Open Profile"
      >
        <UserAvatar
          seed={user?.id || user?.email}
          name={user?.displayName}
          photoUrl={user?.profilePhotoUrl}
          size={34}
        />
      </Pressable>
    </View>
  );
}

function SleekDockedTabBar({ state, descriptors }: TabBarProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  const { data: unreadData } = useQuery({
    queryKey: ['unread-messages-count'],
    queryFn: () => messagesApi.unreadCount(),
    refetchInterval: 4000,
  });
  const unreadMessages = unreadData?.unreadCount || 0;
  const prevUnreadRef = useRef<number | null>(null);
  const notifPlayer = useAudioPlayer(require('../../assets/audio/chat-notif.mp3'));

  useEffect(() => {
    if (unreadData === undefined) return;
    if (prevUnreadRef.current !== null && unreadMessages > prevUnreadRef.current) {
      try {
        void notifPlayer.seekTo(0);
        notifPlayer.play();
      } catch {
        // ignore audio playback errors
      }
    }
    prevUnreadRef.current = unreadMessages;
  }, [notifPlayer, unreadData, unreadMessages]);

  const [menuOpen, setMenuOpen] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [barWidth, setBarWidth] = useState(0);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => setKeyboardOpen(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => setKeyboardOpen(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const tabWidth = barWidth > 0 ? barWidth / state.routes.length : 0;
  const indicatorX = useRef(new Animated.Value(0)).current;
  const sheetAnim = useRef(new Animated.Value(0)).current;
  const plusRotate = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (tabWidth <= 0) return;
    Animated.timing(indicatorX, {
      toValue: state.index * tabWidth,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [indicatorX, state.index, tabWidth]);

  useEffect(() => {
    sheetAnim.stopAnimation();
    plusRotate.stopAnimation();

    if (menuOpen) {
      setMenuVisible(true);
      Animated.parallel([
        Animated.timing(sheetAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(plusRotate, {
          toValue: 1,
          duration: 200,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    } else if (menuVisible) {
      Animated.parallel([
        Animated.timing(sheetAnim, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(plusRotate, {
          toValue: 0,
          duration: 180,
          easing: Easing.in(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setMenuVisible(false);
      });
    }
  }, [menuOpen, menuVisible, plusRotate, sheetAnim]);

  function handleSelectType(reportType: 'LOST' | 'FOUND') {
    setMenuOpen(false);
    router.navigate(`/(tabs)/post?type=${reportType}` as never);
  }

  const plusSpin = plusRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });
  const sheetTranslateY = sheetAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [180, 0],
  });

  return (
    <>
      {menuVisible && (
        <Animated.View
          style={[styles.overlay, { opacity: sheetAnim }]}
          pointerEvents={menuOpen ? 'auto' : 'none'}
        >
          <Pressable
            style={styles.overlayBackdropTap}
            onPress={() => setMenuOpen(false)}
          />
          <Animated.View
            style={[
              styles.sheet,
              {
                paddingBottom: bottomPad + 72,
                transform: [{ translateY: sheetTranslateY }],
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetHeading}>Create a Report</Text>

            <Pressable
              style={({ pressed }) => [styles.sheetRow, pressed && styles.sheetRowPressed]}
              onPress={() => handleSelectType('LOST')}
            >
              <View style={[styles.sheetIconBox, { backgroundColor: ISOLI_THEME.colors.dangerLight }]}>
                <Ionicons name="search-outline" size={20} color={ISOLI_THEME.colors.danger} />
              </View>
              <View style={styles.sheetRowText}>
                <Text style={styles.sheetRowTitle}>Report Lost Item</Text>
                <Text style={styles.sheetRowSub}>Post details &amp; last seen campus spot</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={ISOLI_THEME.colors.textMuted} />
            </Pressable>

            <Pressable
              style={({ pressed }) => [styles.sheetRow, pressed && styles.sheetRowPressed]}
              onPress={() => handleSelectType('FOUND')}
            >
              <View style={[styles.sheetIconBox, { backgroundColor: ISOLI_THEME.colors.primaryLight }]}>
                <Ionicons name="checkmark-circle-outline" size={20} color={ISOLI_THEME.colors.primary} />
              </View>
              <View style={styles.sheetRowText}>
                <Text style={styles.sheetRowTitle}>Report Found Item</Text>
                <Text style={styles.sheetRowSub}>Help return an item to its owner</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={ISOLI_THEME.colors.textMuted} />
            </Pressable>
          </Animated.View>
        </Animated.View>
      )}

      <View
        style={[
          styles.dockBar,
          { paddingBottom: bottomPad },
          keyboardOpen && styles.dockBarHidden,
        ]}
        onLayout={(e) => {
          if (!keyboardOpen) setBarWidth(e.nativeEvent.layout.width);
        }}
      >
          {tabWidth > 0 && (
            <Animated.View
              style={[
                styles.topIndicatorTrack,
                {
                  width: tabWidth,
                  transform: [{ translateX: indicatorX }],
                },
              ]}
            >
              <View style={styles.topIndicatorBar} />
            </Animated.View>
          )}

          {state.routes.map((route, index) => {
            const isFocused = state.index === index;
            const isPostTab = route.name === 'post';
            const config = TAB_CONFIG[route.name] || {
              label: route.name,
              active: 'ellipse' as IoniconName,
              inactive: 'ellipse-outline' as IoniconName,
            };
            const { options } = descriptors[route.key];

            const onPress = () => {
              if (menuOpen) setMenuOpen(false);
              if (!isFocused) {
                router.navigate(`/(tabs)/${route.name}` as never);
              }
            };

            if (isPostTab) {
              return (
                <Pressable
                  key={route.key}
                  accessibilityRole="button"
                  accessibilityLabel="Quick Post Menu"
                  onPress={() => setMenuOpen((prev) => !prev)}
                  style={styles.tabItem}
                  hitSlop={6}
                >
                  <View style={[styles.postSquare, menuOpen && styles.postSquareActive]}>
                    <Animated.View style={{ transform: [{ rotate: plusSpin }] }}>
                      <Ionicons
                        name="add"
                        size={20}
                        color={menuOpen ? '#FFFFFF' : ISOLI_THEME.colors.primary}
                      />
                    </Animated.View>
                  </View>
                  <Text
                    style={[
                      styles.tabLabel,
                      (isFocused || menuOpen) && styles.tabLabelActive,
                    ]}
                  >
                    {config.label}
                  </Text>
                </Pressable>
              );
            }

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={isFocused ? { selected: true } : {}}
                accessibilityLabel={options.title || config.label}
                onPress={onPress}
                style={styles.tabItem}
                hitSlop={6}
              >
                <View style={styles.iconWrap}>
                  <Ionicons
                    name={isFocused ? config.active : config.inactive}
                    size={21}
                    color={
                      isFocused
                        ? ISOLI_THEME.colors.primary
                        : ISOLI_THEME.colors.textMuted
                    }
                  />
                  {route.name === 'messages' && unreadMessages > 0 && (
                    <View style={styles.msgBadge}>
                      <Text style={styles.msgBadgeText}>
                        {unreadMessages > 99 ? '99+' : unreadMessages}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
                  {config.label}
                </Text>
              </Pressable>
            );
          })}
      </View>
    </>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <SleekDockedTabBar {...props} />}
      screenOptions={{
        animation: 'shift',
        headerStyle: { backgroundColor: ISOLI_THEME.colors.surface },
        headerTintColor: ISOLI_THEME.colors.textPrimary,
        headerTitleStyle: { fontWeight: '700' },
        headerRight: () => <HeaderAvatarButton />,
        sceneStyle: {
          backgroundColor: ISOLI_THEME.colors.background,
        },
      }}
    >
      <Tabs.Screen name="home" options={{ title: 'Discover' }} />
      <Tabs.Screen
        name="map"
        options={{
          title: 'Campus Map',
          headerShown: false,
          sceneStyle: { paddingBottom: 0 },
        }}
      />
      <Tabs.Screen name="post" options={{ title: 'Post Report' }} />
      <Tabs.Screen name="my-reports" options={{ title: 'My Reports' }} />
      <Tabs.Screen name="messages" options={{ title: 'Messages' }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    zIndex: 10,
    justifyContent: 'flex-end',
  },
  overlayBackdropTap: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.36)',
  },
  sheet: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 18,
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
    marginBottom: 12,
  },
  sheetHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginBottom: 10,
  },
  sheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  sheetRowPressed: {
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  sheetIconBox: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sheetRowText: {
    flex: 1,
  },
  sheetRowTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  sheetRowSub: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 2,
  },
  dockBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopWidth: 1,
    borderTopColor: ISOLI_THEME.colors.border,
    paddingTop: 8,
    elevation: 0,
  },
  dockBarHidden: {
    display: 'none',
  },
  topIndicatorTrack: {
    position: 'absolute',
    top: 0,
    left: 0,
    alignItems: 'center',
  },
  topIndicatorBar: {
    width: 28,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    paddingVertical: 2,
  },
  iconWrap: {
    position: 'relative',
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postSquare: {
    width: 28,
    height: 24,
    borderRadius: 7,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  postSquareActive: {
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textMuted,
  },
  tabLabelActive: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  msgBadge: {
    position: 'absolute',
    top: -4,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: ISOLI_THEME.colors.danger,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  msgBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '800',
  },
  headerRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginRight: 14,
  },
  headerIconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: ISOLI_THEME.colors.background,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  headerAvatarBtn: {
    position: 'relative',
  },
  headerNotifDot: {
    position: 'absolute',
    top: -1,
    right: -1,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: ISOLI_THEME.colors.danger,
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  headerAvatarImg: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
    borderColor: ISOLI_THEME.colors.primary,
  },
  headerAvatarCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderWidth: 1.5,
    borderColor: ISOLI_THEME.colors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarText: {
    fontSize: 12,
    fontWeight: '800',
    color: ISOLI_THEME.colors.primary,
  },
});
