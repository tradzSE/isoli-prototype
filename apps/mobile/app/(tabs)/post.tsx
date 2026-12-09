import { useEffect, useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ReportType } from '@isoli/shared';
import { BottomSheetModal } from '../../components/BottomSheetModal';
import { CampusMapView, type MapCoordinate } from '../../components/CampusMapView';
import { useUserLocation } from '../../hooks/useUserLocation';
import { categoriesApi, configApi, reportsApi, uploadsApi } from '../../services/api';

const CLSU_DEFAULT_COORD: MapCoordinate = {
  latitude: 15.7354,
  longitude: 120.9317,
};

export default function PostReportScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ type?: ReportType; itemName?: string }>();
  const queryClient = useQueryClient();
  const { status: locationStatus, locating, requestLocation } = useUserLocation();

  const [type, setType] = useState<ReportType>(
    params.type === 'FOUND' ? 'FOUND' : 'LOST'
  );
  const [itemName, setItemName] = useState(
    typeof params.itemName === 'string' ? params.itemName : ''
  );
  const [categoryId, setCategoryId] = useState('');
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [description, setDescription] = useState('');
  const [incidentDate, setIncidentDate] = useState(
    new Date().toISOString().slice(0, 10)
  );
  const [locationName, setLocationName] = useState('');
  const [pinCoord, setPinCoord] = useState<MapCoordinate>(CLSU_DEFAULT_COORD);
  const [hideExactLocation, setHideExactLocation] = useState(false);
  const [selectedPhoto, setSelectedPhoto] = useState<{
    uri: string;
    mimeType: string;
  } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (params.type === 'LOST' || params.type === 'FOUND') {
      setType(params.type);
    }
    if (typeof params.itemName === 'string' && params.itemName.trim()) {
      setItemName(params.itemName);
    }
  }, [params.itemName, params.type]);

  const { data: configData } = useQuery({
    queryKey: ['public-config'],
    queryFn: () => configApi.getPublic(),
  });

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const createMutation = useMutation({
    mutationFn: async () => {
      let photoUrl: string | undefined;
      let photoStorageKey: string | undefined;

      if (selectedPhoto) {
        const uploaded = await uploadsApi.uploadReportPhoto(
          selectedPhoto.uri,
          selectedPhoto.mimeType
        );
        photoUrl = uploaded.url;
        photoStorageKey = uploaded.storageKey;
      }

      return reportsApi.create({
        type,
        itemName,
        categoryId: categoryId || categoriesData?.categories[0]?.id || '',
        description,
        incidentDate: new Date(incidentDate).toISOString(),
        locationName,
        latitude: pinCoord.latitude,
        longitude: pinCoord.longitude,
        hideExactLocation,
        photoUrl: photoUrl ?? null,
        photoStorageKey: photoStorageKey ?? null,
      });
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ['reports'] });
      setItemName('');
      setDescription('');
      setLocationName('');
      setSelectedPhoto(null);
      router.push(`/reports/${res.report.id}?created=true`);
    },
    onError: (err) => {
      setError(err instanceof Error ? err.message : 'Failed to publish report');
    },
  });

  async function handleUseGps() {
    const coords = await requestLocation();
    if (coords) {
      setPinCoord(coords);
    }
  }

  async function handlePickPhoto() {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Photo library permission is required to attach a photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
    });

    if (!result.canceled && result.assets[0]) {
      const asset = result.assets[0];
      setSelectedPhoto({
        uri: asset.uri,
        mimeType: asset.mimeType || 'image/jpeg',
      });
    }
  }

  const tileUrl =
    configData?.mapTileUrl || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  const activeCategoryId = categoryId || categoriesData?.categories[0]?.id || '';
  const selectedCategory = (categoriesData?.categories || []).find(
    (c) => c.id === activeCategoryId
  );

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.headerBlock}>
            <Text style={styles.heading}>Publish a Report</Text>
            <Text style={styles.subtext}>
              Keep sensitive identifying details (such as ID numbers) private for claim verification.
            </Text>
          </View>

          <View style={styles.segmentedRow}>
            {(['LOST', 'FOUND'] as const).map((t) => {
              const active = type === t;
              const isLost = t === 'LOST';
              return (
                <Pressable
                  key={t}
                  style={[
                    styles.segment,
                    active && (isLost ? styles.segmentActiveLost : styles.segmentActiveFound),
                  ]}
                  onPress={() => setType(t)}
                >
                  <Ionicons
                    name={isLost ? 'search-outline' : 'checkmark-circle-outline'}
                    size={16}
                    color={
                      active
                        ? '#FFFFFF'
                        : ISOLI_THEME.colors.textSecondary
                    }
                  />
                  <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                    {isLost ? 'Lost Item' : 'Found Item'}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="cube-outline" size={17} color={ISOLI_THEME.colors.primary} />
              <Text style={styles.sectionTitle}>Item Details</Text>
            </View>

            <Text style={styles.label}>Item Name</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., Black Casio Calculator"
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              value={itemName}
              onChangeText={setItemName}
            />

            <Text style={styles.label}>Category</Text>
            <Pressable
              style={styles.selectInput}
              onPress={() => setCategoryModalOpen(true)}
            >
              <Text style={styles.selectText}>
                {selectedCategory?.name || 'Select a category'}
              </Text>
              <Ionicons
                name="chevron-down"
                size={18}
                color={ISOLI_THEME.colors.textSecondary}
              />
            </Pressable>

            <Text style={styles.label}>
              {type === 'LOST' ? 'Date Lost (YYYY-MM-DD)' : 'Date Found (YYYY-MM-DD)'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="YYYY-MM-DD"
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              value={incidentDate}
              onChangeText={setIncidentDate}
            />

            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Color, brand, or general non-sensitive features..."
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={description}
              onChangeText={setDescription}
            />
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="location-outline" size={17} color={ISOLI_THEME.colors.primary} />
              <Text style={styles.sectionTitle}>Location &amp; Map Pin</Text>
            </View>

            <Text style={styles.label}>
              {type === 'LOST' ? 'Last Known Location' : 'Location Found'}
            </Text>
            <TextInput
              style={styles.input}
              placeholder="e.g., CLSU Main Library 2nd Floor"
              placeholderTextColor={ISOLI_THEME.colors.textMuted}
              value={locationName}
              onChangeText={setLocationName}
            />

            <View style={styles.mapHeaderRow}>
              <Text style={styles.label}>Pin on Map</Text>
              <Pressable style={styles.gpsInlineBtn} onPress={handleUseGps} disabled={locating}>
                <Ionicons name="locate" size={14} color={ISOLI_THEME.colors.primary} />
                <Text style={styles.gpsInlineText}>
                  {locating ? 'Locating...' : 'Use My GPS'}
                </Text>
              </Pressable>
            </View>

            {(locationStatus === 'denied' || locationStatus === 'unavailable') && (
              <Text style={styles.gpsHint}>
                GPS unavailable or denied — tap anywhere on the map to place a pin.
              </Text>
            )}

            <View style={styles.miniMapBox}>
              <CampusMapView
                mode="pick"
                tileUrl={tileUrl}
                center={pinCoord}
                selectedCoordinate={pinCoord}
                onPickCoordinate={setPinCoord}
              />
            </View>
            <Text style={styles.coordCaption}>
              Pin: {pinCoord.latitude.toFixed(5)}, {pinCoord.longitude.toFixed(5)}
            </Text>
          </View>

          <View style={styles.sectionCard}>
            <View style={styles.sectionHeader}>
              <Ionicons name="image-outline" size={17} color={ISOLI_THEME.colors.primary} />
              <Text style={styles.sectionTitle}>Photo &amp; Privacy</Text>
            </View>

            {selectedPhoto ? (
              <View style={styles.photoPreviewBox}>
                <Image source={{ uri: selectedPhoto.uri }} style={styles.photoPreview} />
                <Pressable
                  style={styles.removePhotoBtn}
                  onPress={() => setSelectedPhoto(null)}
                >
                  <Ionicons name="close-circle" size={22} color={ISOLI_THEME.colors.danger} />
                </Pressable>
              </View>
            ) : (
              <Pressable style={styles.photoPickerBtn} onPress={handlePickPhoto}>
                <Ionicons name="camera-outline" size={20} color={ISOLI_THEME.colors.primary} />
                <Text style={styles.photoPickerText}>Attach Item Photo (Optional)</Text>
              </Pressable>
            )}

            <View style={styles.switchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.switchLabel}>Approximate Location Only</Text>
                <Text style={styles.switchHint}>
                  Masks exact coordinates for sensitive items
                </Text>
              </View>
              <Switch
                value={hideExactLocation}
                onValueChange={setHideExactLocation}
                trackColor={{ true: ISOLI_THEME.colors.primary }}
              />
            </View>
          </View>

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            style={[styles.submitButton, createMutation.isPending && styles.disabled]}
            onPress={() => {
              setError(null);
              createMutation.mutate();
            }}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.submitText}>Publish Report</Text>
            )}
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>

      <BottomSheetModal
        visible={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
      >
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>Select Category</Text>
          <Pressable onPress={() => setCategoryModalOpen(false)} hitSlop={8}>
            <Ionicons name="close" size={22} color={ISOLI_THEME.colors.textMuted} />
          </Pressable>
        </View>
        <ScrollView showsVerticalScrollIndicator={false}>
          {(categoriesData?.categories || []).map((cat) => {
            const active = activeCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.modalOption, active && styles.modalOptionActive]}
                onPress={() => {
                  setCategoryId(cat.id);
                  setCategoryModalOpen(false);
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      styles.modalOptionTitle,
                      active && styles.modalOptionTitleActive,
                    ]}
                  >
                    {cat.name}
                  </Text>
                  {cat.description && (
                    <Text style={styles.modalOptionDesc}>{cat.description}</Text>
                  )}
                </View>
                {active && (
                  <Ionicons
                    name="checkmark-circle"
                    size={22}
                    color={ISOLI_THEME.colors.primary}
                  />
                )}
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  scrollContent: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 120,
    gap: 14,
  },
  headerBlock: {
    marginBottom: 2,
  },
  heading: {
    fontSize: 22,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
  },
  subtext: {
    fontSize: 13,
    lineHeight: 18,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 4,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 4,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    gap: 6,
  },
  segment: {
    flex: 1,
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 11,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: ISOLI_THEME.radius.sm,
  },
  segmentActiveLost: {
    backgroundColor: ISOLI_THEME.colors.danger,
  },
  segmentActiveFound: {
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textSecondary,
  },
  segmentTextActive: {
    color: '#FFFFFF',
  },
  sectionCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: ISOLI_THEME.spacing.md,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
    marginBottom: 6,
  },
  input: {
    height: 46,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    backgroundColor: ISOLI_THEME.colors.background,
    paddingHorizontal: 12,
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 14,
  },
  textArea: {
    height: 96,
    paddingTop: 11,
    marginBottom: 0,
  },
  chipsRow: {
    gap: 8,
    marginBottom: 14,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: ISOLI_THEME.radius.full,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  chipActive: {
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderColor: ISOLI_THEME.colors.primary,
  },
  chipText: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
  },
  chipTextActive: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  mapHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  gpsInlineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: ISOLI_THEME.radius.full,
  },
  gpsInlineText: {
    fontSize: 12,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  gpsHint: {
    fontSize: 11,
    color: ISOLI_THEME.colors.warning,
    marginBottom: 6,
  },
  miniMapBox: {
    height: 190,
    borderRadius: ISOLI_THEME.radius.md,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    marginBottom: 6,
  },
  coordCaption: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
  },
  photoPickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: ISOLI_THEME.colors.primary,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderRadius: ISOLI_THEME.radius.md,
    paddingVertical: 14,
    marginBottom: 14,
  },
  photoPickerText: {
    fontSize: 13,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  photoPreviewBox: {
    position: 'relative',
    marginBottom: 14,
  },
  photoPreview: {
    width: '100%',
    height: 170,
    borderRadius: ISOLI_THEME.radius.md,
  },
  removePhotoBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  switchLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
  },
  switchHint: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
    marginTop: 2,
  },
  error: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 13,
    textAlign: 'center',
  },
  submitButton: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingVertical: 15,
    borderRadius: ISOLI_THEME.radius.md,
    alignItems: 'center',
    shadowColor: ISOLI_THEME.colors.primaryDark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 3,
  },
  disabled: {
    opacity: 0.65,
  },
  submitText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  selectInput: {
    height: 46,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    backgroundColor: ISOLI_THEME.colors.background,
    paddingHorizontal: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectText: {
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
    fontWeight: '500',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.35)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  modalCard: {
    width: '100%',
    maxWidth: 440,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 22,
    padding: 20,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 13,
    paddingHorizontal: 14,
    borderRadius: ISOLI_THEME.radius.md,
    marginBottom: 6,
  },
  modalOptionActive: {
    backgroundColor: ISOLI_THEME.colors.primaryLight,
  },
  modalOptionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textPrimary,
  },
  modalOptionTitleActive: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  modalOptionDesc: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
    marginTop: 2,
  },
});
