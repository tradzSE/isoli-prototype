import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Keyboard,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ReportItem, type ReportType } from '@isoli/shared';
import { CampusMapView, type HandoverPin } from '../../components/CampusMapView';
import { getDistanceMeters, useUserLocation } from '../../hooks/useUserLocation';
import { configApi, reportsApi, resolveMediaUrl } from '../../services/api';

export default function MapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [typeFilter, setTypeFilter] = useState<'ALL' | ReportType>('ALL');
  const [searchText, setSearchText] = useState('');
  const [selectedReport, setSelectedReport] = useState<ReportItem | null>(null);
  const [selectedHandover, setSelectedHandover] = useState<HandoverPin | null>(null);
  const [showRoute, setShowRoute] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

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
  const [routeError, setRouteError] = useState<string | null>(null);
  const { location, status: locationStatus, locating, requestLocation } = useUserLocation();

  const cardSlideY = useRef(new Animated.Value(30)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;

  const { data: configData } = useQuery({
    queryKey: ['public-config'],
    queryFn: () => configApi.getPublic(),
  });

  const { data: reportsData } = useQuery({
    queryKey: ['reports', 'map', typeFilter, searchText],
    queryFn: () =>
      reportsApi.list({
        type: typeFilter === 'ALL' ? undefined : typeFilter,
        search: searchText.trim() || undefined,
        status: 'ACTIVE',
        limit: 50,
      }),
  });

  useEffect(() => {
    if (selectedReport || selectedHandover) {
      cardSlideY.setValue(24);
      cardOpacity.setValue(0);
      Animated.parallel([
        Animated.timing(cardSlideY, {
          toValue: 0,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(cardOpacity, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [cardOpacity, cardSlideY, selectedHandover, selectedReport]);

  const tileUrl =
    configData?.mapTileUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const center = location || configData?.defaultCenter || {
    latitude: 15.7354,
    longitude: 120.9317,
  };

  const reports = reportsData?.items || [];
  const handoverLocations = configData?.handoverLocations || [];
  const thumb = selectedReport ? resolveMediaUrl(selectedReport.photoUrl) : null;
  const topOffset = Math.max(insets.top, 12) + 8;

  const handoverCoord =
    selectedHandover &&
    selectedHandover.latitude !== null &&
    selectedHandover.longitude !== null
      ? {
          latitude: selectedHandover.latitude,
          longitude: selectedHandover.longitude,
        }
      : null;

  const routeTarget = showRoute && location ? handoverCoord : null;
  const distanceMeters =
    handoverCoord && location
      ? Math.round(getDistanceMeters(location, handoverCoord))
      : null;
  const walkMinutes =
    distanceMeters !== null ? Math.max(1, Math.round(distanceMeters / 80)) : null;

  async function handleGetDirections() {
    setRouteError(null);
    if (showRoute) {
      setShowRoute(false);
      return;
    }

    let currentLoc = location;
    if (!currentLoc) {
      currentLoc = await requestLocation();
    }

    if (!currentLoc) {
      setRouteError('Turn on or allow location access to show walking directions.');
      return;
    }

    setShowRoute(true);
  }

  return (
    <View style={styles.container}>
      <CampusMapView
        mode="browse"
        tileUrl={tileUrl}
        center={center}
        reports={reports}
        handoverLocations={handoverLocations}
        userLocation={location}
        routeTarget={routeTarget}
        selectedReportId={selectedReport?.id}
        onSelectReport={(rep) => {
          setSelectedHandover(null);
          setShowRoute(false);
          setRouteError(null);
          setSelectedReport(rep);
        }}
        onSelectHandoverLocation={(loc) => {
          setSelectedReport(null);
          setSelectedHandover(loc);
          setShowRoute(false);
          setRouteError(null);
        }}
      />

      <View pointerEvents="box-none" style={[styles.floatingTop, { top: topOffset }]}>
        <View style={styles.glassSearchBar}>
          <BlurView intensity={65} tint="light" style={styles.glassSearchInner}>
            <Ionicons name="search" size={18} color={ISOLI_THEME.colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search campus map..."
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              value={searchText}
              onChangeText={setSearchText}
            />
            {searchText.length > 0 && (
              <Pressable onPress={() => setSearchText('')} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color={ISOLI_THEME.colors.textMuted} />
              </Pressable>
            )}
            <Pressable
              style={styles.gpsBtn}
              onPress={() => {
                void requestLocation();
              }}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator size="small" color={ISOLI_THEME.colors.primary} />
              ) : (
                <Ionicons name="locate" size={18} color={ISOLI_THEME.colors.primary} />
              )}
            </Pressable>
          </BlurView>
        </View>

        <View style={styles.filterRow}>
          {(['ALL', 'LOST', 'FOUND'] as const).map((tab) => {
            const active = typeFilter === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => {
                  setTypeFilter(tab);
                  setSelectedReport(null);
                }}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {tab === 'ALL'
                    ? `All (${reports.length})`
                    : tab === 'LOST'
                      ? 'Lost'
                      : 'Found'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {(locationStatus === 'denied' || locationStatus === 'unavailable') && (
          <View style={styles.permissionPill}>
            <Ionicons name="information-circle" size={14} color={ISOLI_THEME.colors.warning} />
            <Text style={styles.permissionText}>
              Location off — pan &amp; zoom freely
            </Text>
          </View>
        )}
      </View>

      {!keyboardOpen && (
        <View style={[styles.legendBar, { bottom: 14 }]}>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: ISOLI_THEME.colors.danger }]} />
            <Text style={styles.legendLabel}>Lost</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendDot, { backgroundColor: ISOLI_THEME.colors.primary }]} />
            <Text style={styles.legendLabel}>Found</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendSquare, { backgroundColor: ISOLI_THEME.colors.accent }]} />
            <Text style={styles.legendLabel}>Handover Spot</Text>
          </View>
        </View>
      )}

      {selectedReport && !keyboardOpen && (
        <Animated.View
          style={[
            styles.previewCard,
            {
              bottom: 54,
              opacity: cardOpacity,
              transform: [{ translateY: cardSlideY }],
            },
          ]}
        >
          <View style={styles.previewRow}>
            {thumb ? (
              <Image source={{ uri: thumb }} style={styles.previewThumb} />
            ) : (
              <View style={styles.previewThumbPlaceholder}>
                <Ionicons name="cube-outline" size={24} color={ISOLI_THEME.colors.textMuted} />
              </View>
            )}
            <View style={styles.previewInfo}>
              <View style={styles.previewTop}>
                <Text
                  style={[
                    styles.previewTypeText,
                    {
                      color:
                        selectedReport.type === 'LOST'
                          ? ISOLI_THEME.colors.danger
                          : ISOLI_THEME.colors.primary,
                    },
                  ]}
                >
                  {selectedReport.type === 'LOST' ? 'Lost' : 'Found'}
                </Text>
                <Pressable onPress={() => setSelectedReport(null)} hitSlop={8}>
                  <Ionicons name="close" size={18} color={ISOLI_THEME.colors.textMuted} />
                </Pressable>
              </View>
              <Text style={styles.previewTitle} numberOfLines={1}>
                {selectedReport.itemName}
              </Text>
              <Text style={styles.previewLocation} numberOfLines={1}>
                {selectedReport.locationName}
              </Text>
              <Pressable
                style={styles.previewCta}
                onPress={() => router.push(`/reports/${selectedReport.id}`)}
              >
                <Text style={styles.previewCtaText}>View Full Report</Text>
                <Ionicons name="arrow-forward" size={14} color={ISOLI_THEME.colors.primary} />
              </Pressable>
            </View>
          </View>
        </Animated.View>
      )}

      {selectedHandover && !keyboardOpen && (
        <Animated.View
          style={[
            styles.previewCard,
            {
              bottom: 54,
              opacity: cardOpacity,
              transform: [{ translateY: cardSlideY }],
            },
          ]}
        >
          <View style={styles.previewRow}>
            {selectedHandover.imageUrl ? (
              <Image
                source={{ uri: resolveMediaUrl(selectedHandover.imageUrl) || undefined }}
                style={styles.previewThumb}
              />
            ) : null}
            <View style={{ flex: 1 }}>
              <View style={styles.previewTop}>
                <View style={styles.handoverHeaderLeft}>
                  <Text style={styles.handoverLabel}>Safe handover spot</Text>
                  {distanceMeters !== null && (
                    <Text style={styles.distanceChip}>
                      {distanceMeters < 1000
                        ? `${distanceMeters} m`
                        : `${(distanceMeters / 1000).toFixed(2)} km`}{' '}
                      • ~{walkMinutes} min
                    </Text>
                  )}
                </View>
                <Pressable
                  onPress={() => {
                    setSelectedHandover(null);
                    setShowRoute(false);
                  }}
                  hitSlop={8}
                >
                  <Ionicons name="close" size={18} color={ISOLI_THEME.colors.textMuted} />
                </Pressable>
              </View>
              <Text style={[styles.previewTitle, { marginTop: 6 }]}>{selectedHandover.name}</Text>
              {selectedHandover.description && (
                <Text style={styles.previewLocation}>{selectedHandover.description}</Text>
              )}
            </View>
          </View>
          {routeError && <Text style={styles.routeErrorText}>{routeError}</Text>}
          <View style={styles.handoverActions}>
            <Pressable
              style={[
                styles.primaryActionBtn,
                showRoute && styles.primaryActionBtnActive,
              ]}
              onPress={() => {
                void handleGetDirections();
              }}
              disabled={locating}
            >
              {locating ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <>
                  <Ionicons
                    name={showRoute ? 'close-circle-outline' : 'navigate'}
                    size={16}
                    color="#FFFFFF"
                  />
                  <Text style={styles.primaryActionText}>
                    {showRoute ? 'Hide Directions' : 'Get Directions'}
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#E8EEF3',
  },
  floatingTop: {
    position: 'absolute',
    left: 14,
    right: 14,
    gap: 8,
  },
  glassSearchBar: {
    borderRadius: 24,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.85)',
    backgroundColor: 'rgba(255, 255, 255, 0.82)',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 4,
  },
  glassSearchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    height: 46,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
  },
  gpsBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  filterRow: {
    flexDirection: 'row',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  filterChipActive: {
    backgroundColor: ISOLI_THEME.colors.primary,
    borderColor: ISOLI_THEME.colors.primary,
  },
  filterText: {
    fontSize: 12,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textSecondary,
  },
  filterTextActive: {
    color: '#FFFFFF',
  },
  permissionPill: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: ISOLI_THEME.colors.accentLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 9999,
  },
  permissionText: {
    fontSize: 11,
    fontWeight: '600',
    color: ISOLI_THEME.colors.warning,
  },
  legendBar: {
    position: 'absolute',
    left: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
    borderRadius: 9999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    flexDirection: 'row',
    gap: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendDot: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
  },
  legendSquare: {
    width: 9,
    height: 9,
    borderRadius: 2,
  },
  legendLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
  },
  previewCard: {
    position: 'absolute',
    left: 14,
    right: 14,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.14,
    shadowRadius: 16,
    elevation: 8,
  },
  previewRow: {
    flexDirection: 'row',
    gap: 12,
  },
  previewThumb: {
    width: 72,
    height: 72,
    borderRadius: ISOLI_THEME.radius.md,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  previewThumbPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: ISOLI_THEME.radius.md,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewInfo: {
    flex: 1,
    justifyContent: 'space-between',
  },
  previewTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewTypeText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  handoverLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.warning,
  },
  previewTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  previewLocation: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
  },
  previewCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  previewCtaText: {
    fontSize: 12,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  handoverHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distanceChip: {
    fontSize: 11,
    fontWeight: '700',
    color: '#2563EB',
  },
  handoverActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  secondaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#2563EB',
    backgroundColor: '#EFF6FF',
  },
  secondaryActionBtnActive: {
    backgroundColor: '#2563EB',
  },
  secondaryActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#2563EB',
  },
  secondaryActionTextActive: {
    color: '#FFFFFF',
  },
  primaryActionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#2563EB',
  },
  primaryActionBtnActive: {
    backgroundColor: ISOLI_THEME.colors.textSecondary,
  },
  routeErrorText: {
    fontSize: 12,
    color: ISOLI_THEME.colors.danger,
    marginTop: 6,
  },
  primaryActionText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
