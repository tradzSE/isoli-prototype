import { useState } from 'react';
import { useRouter } from 'expo-router';
import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
  type BarcodeScanningResult,
} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ItemTagItem } from '@isoli/shared';
import { itemTagsApi } from '../services/api';

function extractTagToken(raw: string): string | null {
  const trimmed = raw.trim();
  const match = trimmed.match(/^isoli:\/\/tag\/([a-zA-Z0-9_-]+)$/);
  if (match) return match[1];
  if (/^[a-f0-9]{12,64}$/i.test(trimmed)) return trimmed;
  return null;
}

export default function ScanQrScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [permission, requestPermission] = useCameraPermissions();
  const [scanning, setScanning] = useState(true);
  const [loading, setLoading] = useState(false);
  const [scannedTag, setScannedTag] = useState<ItemTagItem | null>(null);
  const [copiedContact, setCopiedContact] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCopyContact() {
    if (!scannedTag?.contactInfo) return;
    await Clipboard.setStringAsync(scannedTag.contactInfo);
    setCopiedContact(true);
    setTimeout(() => setCopiedContact(false), 1800);
  }

  async function lookupQrData(rawData: string) {
    setScanning(false);
    setError(null);

    const token = extractTagToken(rawData);
    if (!token) {
      setError('This QR code is not a valid ISOLI item tag.');
      return;
    }

    setLoading(true);
    try {
      const res = await itemTagsApi.scanByToken(token);
      setScannedTag(res.tag);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not find item details for this QR tag.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleBarcodeScanned(result: BarcodeScanningResult) {
    if (!scanning || loading) return;
    await lookupQrData(result.data || '');
  }

  async function handleUploadQrImage() {
    if (loading) return;
    setError(null);

    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      setError('Photo library permission is needed to upload a QR image.');
      return;
    }

    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 1,
    });

    if (picked.canceled || !picked.assets[0]?.uri) return;

    setLoading(true);
    setScanning(false);
    try {
      const results = await scanFromURLAsync(picked.assets[0].uri, ['qr']);
      if (!results.length || !results[0]?.data) {
        setError('No QR code found in the selected image.');
        setLoading(false);
        return;
      }
      await lookupQrData(results[0].data);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to read QR code from the selected image.'
      );
      setLoading(false);
    }
  }

  function resetScanner() {
    setScannedTag(null);
    setError(null);
    setScanning(true);
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={ISOLI_THEME.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Scan Item QR</Text>
        <Pressable
          onPress={() => {
            void handleUploadQrImage();
          }}
          hitSlop={8}
          accessibilityLabel="Upload QR Image"
        >
          <Ionicons name="image-outline" size={22} color={ISOLI_THEME.colors.primary} />
        </Pressable>
      </View>

      {!permission ? (
        <View style={styles.centered}>
          <ActivityIndicator color={ISOLI_THEME.colors.primary} />
        </View>
      ) : scannedTag ? (
        <ScrollView
          contentContainerStyle={[
            styles.resultScroll,
            { paddingBottom: Math.max(insets.bottom, 16) + 12 },
          ]}
        >
          <View style={styles.resultCard}>
            <View>
              <View style={styles.resultHeader}>
              <View style={styles.resultIcon}>
                <Ionicons name="checkmark-circle" size={26} color={ISOLI_THEME.colors.primary} />
              </View>
              <Text style={styles.resultHeading}>Owner Tag Verified</Text>
              <Text style={styles.resultSub}>
                Use the details below to return this belonging.
              </Text>
            </View>

            <View style={styles.contactHero}>
              <View style={styles.contactHeroRow}>
                <View style={styles.contactHeroTextWrap}>
                  <Text style={styles.contactHeroLabel}>CONTACT</Text>
                  <Text style={styles.contactHeroValue} selectable>
                    {scannedTag.contactInfo || 'No contact provided'}
                  </Text>
                </View>
                {scannedTag.contactInfo ? (
                  <Pressable
                    style={styles.copyChip}
                    onPress={() => {
                      void handleCopyContact();
                    }}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={copiedContact ? 'checkmark' : 'copy-outline'}
                      size={15}
                      color={ISOLI_THEME.colors.primary}
                    />
                    <Text style={styles.copyChipText}>
                      {copiedContact ? 'Copied' : 'Copy'}
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            </View>

            {(scannedTag.itemName || scannedTag.categoryName || scannedTag.note) && (
              <View style={styles.detailsList}>
                {scannedTag.itemName ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Name</Text>
                    <Text style={styles.detailValue}>{scannedTag.itemName}</Text>
                  </View>
                ) : null}

                {scannedTag.categoryName ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Section / Dept</Text>
                    <Text style={styles.detailValue}>{scannedTag.categoryName}</Text>
                  </View>
                ) : null}

                {scannedTag.note ? (
                  <View style={styles.detailRow}>
                    <Text style={styles.detailLabel}>Note</Text>
                    <Text style={styles.detailValue}>{scannedTag.note}</Text>
                  </View>
                ) : null}
              </View>
            )}
            </View>

            <View style={styles.resultActions}>
              <Pressable
                style={styles.primaryBtn}
                onPress={() => router.replace('/(tabs)/post?type=FOUND' as never)}
              >
                <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
                <Text style={styles.primaryBtnText}>Post Found Report</Text>
              </Pressable>

              <Pressable style={styles.ghostBtn} onPress={resetScanner}>
                <Text style={styles.ghostBtnText}>Scan Another</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      ) : !permission.granted ? (
        <View style={styles.centered}>
          <Ionicons name="camera-outline" size={44} color={ISOLI_THEME.colors.primary} />
          <Text style={styles.permTitle}>Camera Access Needed</Text>
          <Text style={styles.permSub}>
            Allow camera access to scan QR tags, or upload a QR image from your gallery.
          </Text>
          <Pressable
            style={styles.primaryBtn}
            onPress={() => {
              void requestPermission();
            }}
          >
            <Text style={styles.primaryBtnText}>Allow Camera</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryBtn}
            onPress={() => {
              void handleUploadQrImage();
            }}
          >
            <Text style={styles.secondaryBtnText}>Upload QR Image</Text>
          </Pressable>
          {error ? <Text style={styles.errorInline}>{error}</Text> : null}
        </View>
      ) : (
        <View style={styles.cameraWrap}>
          <CameraView
            style={styles.camera}
            facing="back"
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={scanning ? handleBarcodeScanned : undefined}
          />
          <View style={styles.overlayFrame} pointerEvents="box-none">
            <View style={styles.scanBox} pointerEvents="none" />
            <Text style={styles.scanHint} pointerEvents="none">
              Point your camera at the ISOLI QR tag
            </Text>
            <Pressable
              style={styles.uploadPillBtn}
              onPress={() => {
                void handleUploadQrImage();
              }}
            >
              <Ionicons name="image-outline" size={16} color="#FFFFFF" />
              <Text style={styles.uploadPillText}>Upload QR Image</Text>
            </Pressable>
          </View>

          {loading && (
            <View style={styles.loadingOverlay}>
              <ActivityIndicator size="large" color="#FFFFFF" />
              <Text style={styles.loadingText}>Reading QR tag...</Text>
            </View>
          )}

          {error && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable style={styles.retryBtn} onPress={resetScanner}>
                <Text style={styles.retryText}>Try Again</Text>
              </Pressable>
            </View>
          )}
        </View>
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
    paddingVertical: 12,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 28,
    gap: 10,
  },
  permTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  permSub: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    textAlign: 'center',
    marginBottom: 8,
  },
  errorInline: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  cameraWrap: {
    flex: 1,
    position: 'relative',
    backgroundColor: '#000000',
  },
  camera: {
    flex: 1,
  },
  overlayFrame: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  scanBox: {
    width: 230,
    height: 230,
    borderRadius: 20,
    borderWidth: 3,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  scanHint: {
    marginTop: 18,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 9999,
  },
  uploadPillBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 9999,
  },
  uploadPillText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 10,
  },
  loadingText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  errorBanner: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 24,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    gap: 10,
  },
  errorText: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  resultScroll: {
    padding: ISOLI_THEME.spacing.md,
  },
  resultCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  resultHeader: {
    alignItems: 'center',
    marginBottom: 16,
  },
  resultIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultHeading: {
    fontSize: 18,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
  },
  resultSub: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 3,
    textAlign: 'center',
  },
  contactHero: {
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderRadius: 14,
    padding: 14,
    marginBottom: 14,
  },
  contactHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  contactHeroTextWrap: {
    flex: 1,
  },
  copyChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: ISOLI_THEME.colors.surface,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
  },
  copyChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: ISOLI_THEME.colors.primary,
  },
  contactHeroLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    color: ISOLI_THEME.colors.primary,
    marginBottom: 4,
  },
  contactHeroValue: {
    fontSize: 17,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  detailsList: {
    borderTopWidth: 1,
    borderTopColor: ISOLI_THEME.colors.border,
    paddingTop: 12,
    gap: 10,
    marginBottom: 16,
  },
  detailRow: {
    gap: 2,
  },
  detailLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textMuted,
  },
  detailValue: {
    fontSize: 14,
    fontWeight: '500',
    color: ISOLI_THEME.colors.textPrimary,
    lineHeight: 20,
  },
  resultActions: {
    gap: 10,
    marginTop: 4,
  },
  primaryBtn: {
    width: '100%',
    height: 46,
    backgroundColor: ISOLI_THEME.colors.primary,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: ISOLI_THEME.colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
  },
  ghostBtn: {
    width: '100%',
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: ISOLI_THEME.colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
});
