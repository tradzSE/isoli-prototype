import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as MediaLibrary from 'expo-media-library';
import ViewShot from 'react-native-view-shot';
import {
  ActivityIndicator,
  Animated,
  Easing,
  FlatList,
  Image,
  KeyboardAvoidingView,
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
import { ISOLI_THEME, type ItemTagItem } from '@isoli/shared';
import { ActionToast, type ToastState } from '../components/ActionToast';
import { BottomSheetModal } from '../components/BottomSheetModal';
import { QrCodeView } from '../components/QrCodeView';
import { itemTagsApi } from '../services/api';

export function buildTagQrPayload(token: string): string {
  return `isoli://tag/${token}`;
}

export default function QrTagsScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();

  const [createOpen, setCreateOpen] = useState(false);
  const [editingTag, setEditingTag] = useState<ItemTagItem | null>(null);
  const [selectedTag, setSelectedTag] = useState<ItemTagItem | null>(null);
  const [pendingDeleteTag, setPendingDeleteTag] = useState<ItemTagItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [note, setNote] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [captureTag, setCaptureTag] = useState<ItemTagItem | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const stickerRef = useRef<{ capture?: () => Promise<string> } | null>(null);
  const sheetSlide = useRef(new Animated.Value(480)).current;
  const sheetBackdrop = useRef(new Animated.Value(0)).current;

  function showToast(message: string, variant: 'success' | 'error' = 'success') {
    setToast({ id: Date.now(), message, variant });
  }

  useEffect(() => {
    if (createOpen) {
      sheetSlide.setValue(480);
      sheetBackdrop.setValue(0);
      Animated.parallel([
        Animated.timing(sheetBackdrop, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(sheetSlide, {
          toValue: 0,
          duration: 250,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [createOpen, sheetBackdrop, sheetSlide]);

  function closeCreateSheet() {
    Animated.parallel([
      Animated.timing(sheetBackdrop, {
        toValue: 0,
        duration: 210,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
      Animated.timing(sheetSlide, {
        toValue: 480,
        duration: 220,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start(({ finished }) => {
      if (finished) {
        setCreateOpen(false);
      }
    });
  }

  const { data, isLoading } = useQuery({
    queryKey: ['item-tags', 'mine'],
    queryFn: () => itemTagsApi.listMine(),
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        contactInfo: contactInfo.trim(),
        itemName: itemName.trim() || undefined,
        categoryName: categoryName.trim() || undefined,
        note: note.trim() || undefined,
      };
      if (editingTag) {
        return itemTagsApi.update(editingTag.id, {
          contactInfo: contactInfo.trim(),
          itemName: itemName.trim(),
          categoryName: categoryName.trim(),
          note: note.trim(),
        });
      }
      return itemTagsApi.create(payload);
    },
    onSuccess: (res) => {
      setItemName('');
      setCategoryName('');
      setNote('');
      setContactInfo('');
      setEditingTag(null);
      setCreateOpen(false);
      setSelectedTag(res.tag);
      void queryClient.invalidateQueries({ queryKey: ['item-tags', 'mine'] });
    },
    onError: (err) => {
      showToast(
        err instanceof Error ? err.message : 'Unable to save QR tag. Please try again.',
        'error'
      );
    },
  });

  function openCreateSheet() {
    setEditingTag(null);
    setContactInfo('');
    setItemName('');
    setCategoryName('');
    setNote('');
    setCreateOpen(true);
  }

  function openEditSheet(tag: ItemTagItem) {
    setSelectedTag(null);
    setEditingTag(tag);
    setContactInfo(tag.contactInfo || '');
    setItemName(tag.itemName || '');
    setCategoryName(tag.categoryName || '');
    setNote(tag.note || '');
    setCreateOpen(true);
  }

  const deleteMutation = useMutation({
    mutationFn: (id: string) => itemTagsApi.remove(id),
    onSuccess: (_, deletedId) => {
      setPendingDeleteTag(null);
      if (selectedTag?.id === deletedId) setSelectedTag(null);
      showToast('QR tag deleted', 'success');
      void queryClient.invalidateQueries({ queryKey: ['item-tags', 'mine'] });
    },
    onError: (err) => {
      setPendingDeleteTag(null);
      showToast(
        err instanceof Error ? err.message : 'Unable to delete QR tag right now.',
        'error'
      );
    },
  });

  async function handleDownloadQr(tag: ItemTagItem) {
    try {
      setDownloadingId(tag.id);
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        showToast('Photo library permission is needed to save the QR image.', 'error');
        return;
      }

      setCaptureTag(tag);
      await new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          setTimeout(resolve, 160);
        });
      });

      if (!stickerRef.current?.capture) {
        throw new Error('QR sticker is not ready yet.');
      }

      const uri = await stickerRef.current.capture();
      await MediaLibrary.Asset.create(uri);
      showToast('QR saved to gallery', 'success');
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Unable to save QR image right now.',
        'error'
      );
    } finally {
      setCaptureTag(null);
      setDownloadingId(null);
    }
  }

  function handleDelete(tag: ItemTagItem) {
    setPendingDeleteTag(tag);
  }

  const tags = data?.tags || [];

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.topBar}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={ISOLI_THEME.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle}>Item QR Tags</Text>
        <Pressable
          style={styles.addBtn}
          onPress={openCreateSheet}
          accessibilityLabel="Create New QR Tag"
        >
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </Pressable>
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={ISOLI_THEME.colors.primary} />
        </View>
      ) : (
        <FlatList
          data={tags}
          keyExtractor={(item) => item.id}
          contentContainerStyle={[
            styles.listContent,
            { paddingBottom: Math.max(insets.bottom, 16) + 20 },
          ]}
          ListEmptyComponent={
            <View style={styles.emptyWrap}>
              <View style={styles.emptyCircle}>
                <Ionicons name="qr-code-outline" size={32} color={ISOLI_THEME.colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No Contact QR Tags</Text>
              <Text style={styles.emptyBody}>
                Create a printable owner contact sticker for your belongings so anyone who finds them can scan and reach you.
              </Text>
              <Pressable style={styles.emptyCta} onPress={openCreateSheet}>
                <Text style={styles.emptyCtaText}>Create QR Tag</Text>
              </Pressable>
            </View>
          }
          renderItem={({ item }) => (
            <Pressable
              style={({ pressed }) => [styles.tagRow, pressed && styles.tagRowPressed]}
              onPress={() => setSelectedTag(item)}
            >
              <QrCodeView value={buildTagQrPayload(item.token)} size={78} />

              <View style={styles.tagInfo}>
                <View style={styles.tagHeader}>
                  <Text style={styles.tagTitle} numberOfLines={1}>
                    {item.itemName}
                  </Text>
                  {item.categoryName ? (
                    <Text style={styles.tagCategory} numberOfLines={1}>
                      {item.categoryName}
                    </Text>
                  ) : null}
                </View>

                {item.contactInfo ? (
                  <Text style={styles.tagDetail} numberOfLines={1}>
                    {item.contactInfo}
                  </Text>
                ) : null}
                {item.note ? (
                  <Text style={styles.tagNote} numberOfLines={2}>
                    {item.note}
                  </Text>
                ) : null}

                <View style={styles.rowActions}>
                  <View style={styles.rowLeftActions}>
                    <Pressable
                      style={styles.printLink}
                      onPress={() => {
                        void handleDownloadQr(item);
                      }}
                      disabled={downloadingId === item.id}
                      hitSlop={6}
                    >
                      <Ionicons
                        name="download-outline"
                        size={15}
                        color={ISOLI_THEME.colors.primary}
                      />
                      <Text style={styles.printLinkText}>
                        {downloadingId === item.id ? 'Saving...' : 'Download QR'}
                      </Text>
                    </Pressable>

                    <Pressable
                      style={styles.editLink}
                      onPress={() => openEditSheet(item)}
                      hitSlop={6}
                    >
                      <Ionicons
                        name="create-outline"
                        size={15}
                        color={ISOLI_THEME.colors.textSecondary}
                      />
                      <Text style={styles.editLinkText}>Edit</Text>
                    </Pressable>
                  </View>

                  <Pressable
                    onPress={() => handleDelete(item)}
                    disabled={deleteMutation.isPending}
                    hitSlop={8}
                    accessibilityLabel={`Delete ${item.itemName}`}
                  >
                    <Ionicons
                      name="trash-outline"
                      size={16}
                      color={ISOLI_THEME.colors.textMuted}
                    />
                  </Pressable>
                </View>
              </View>
            </Pressable>
          )}
        />
      )}

      {/* Full QR Sticker Preview Modal */}
      <Modal
        visible={Boolean(selectedTag)}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setSelectedTag(null)}
      >
        <View style={styles.modalOverlay}>
          <Pressable style={styles.modalBackdrop} onPress={() => setSelectedTag(null)} />
          {selectedTag && (
            <View style={styles.previewCard}>
              <Text style={styles.previewEyebrow}>ISOLI ITEM STICKER</Text>
              <Text style={styles.previewName}>{selectedTag.itemName}</Text>
              {selectedTag.categoryName ? (
                <Text style={styles.previewCat}>{selectedTag.categoryName}</Text>
              ) : null}

              <View style={styles.previewQrWrap}>
                <QrCodeView value={buildTagQrPayload(selectedTag.token)} size={190} />
              </View>

              {selectedTag.contactInfo ? (
                <Text style={styles.previewDetail}>{selectedTag.contactInfo}</Text>
              ) : null}
              {selectedTag.note ? (
                <Text style={styles.previewNote}>{selectedTag.note}</Text>
              ) : null}

              <Pressable
                style={styles.modalPrimaryBtn}
                onPress={() => {
                  void handleDownloadQr(selectedTag);
                }}
                disabled={downloadingId === selectedTag.id}
              >
                {downloadingId === selectedTag.id ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="download-outline" size={18} color="#FFFFFF" />
                    <Text style={styles.modalPrimaryText}>Download QR</Text>
                  </>
                )}
              </Pressable>

              <Pressable
                style={styles.modalSecondaryBtn}
                onPress={() => openEditSheet(selectedTag)}
              >
                <Ionicons name="create-outline" size={17} color={ISOLI_THEME.colors.primary} />
                <Text style={styles.modalSecondaryText}>Edit Contact Details</Text>
              </Pressable>

              <Pressable style={styles.modalCloseBtn} onPress={() => setSelectedTag(null)}>
                <Text style={styles.modalCloseText}>Close</Text>
              </Pressable>
            </View>
          )}
        </View>
      </Modal>

      {/* Create QR Tag Bottom Sheet */}
      <Modal
        visible={createOpen}
        transparent
        statusBarTranslucent
        animationType="none"
        onRequestClose={closeCreateSheet}
      >
        <KeyboardAvoidingView
          style={styles.sheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <Animated.View style={[styles.modalBackdrop, { opacity: sheetBackdrop }]}>
            <Pressable style={styles.backdropTap} onPress={closeCreateSheet} />
          </Animated.View>
          <Animated.View
            style={[
              styles.sheetCard,
              {
                paddingBottom: Math.max(insets.bottom, 16) + 8,
                transform: [{ translateY: sheetSlide }],
              },
            ]}
          >
            <View style={styles.sheetHandle} />
            <Text style={styles.sheetTitle}>
              {editingTag ? 'Edit Owner QR Tag' : 'New Owner QR Tag'}
            </Text>

            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Text style={styles.label}>Contact Info *</Text>
              <TextInput
                style={styles.input}
                value={contactInfo}
                onChangeText={setContactInfo}
                placeholder="e.g. 0917-xxx-xxxx, Messenger, or email"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
              />

              <Text style={styles.label}>Name (optional)</Text>
              <TextInput
                style={styles.input}
                value={itemName}
                onChangeText={setItemName}
                placeholder="e.g. Juan Dela Cruz"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
              />

              <Text style={styles.label}>Section / Department (optional)</Text>
              <TextInput
                style={styles.input}
                value={categoryName}
                onChangeText={setCategoryName}
                placeholder="e.g. BSIT 4A, College of Engineering"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
              />

              <Text style={styles.label}>Note (optional)</Text>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={note}
                onChangeText={setNote}
                placeholder="e.g. If found, please message me or drop off at OSA"
                placeholderTextColor={ISOLI_THEME.colors.textMuted}
                multiline
              />

              <Pressable
                style={[
                  styles.modalPrimaryBtn,
                  { marginTop: 16 },
                  (contactInfo.trim().length < 3 || saveMutation.isPending) && styles.btnDisabled,
                ]}
                disabled={contactInfo.trim().length < 3 || saveMutation.isPending}
                onPress={() => saveMutation.mutate()}
              >
                {saveMutation.isPending ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalPrimaryText}>
                    {editingTag ? 'Save Changes' : 'Generate Tag'}
                  </Text>
                )}
              </Pressable>
            </ScrollView>
          </Animated.View>
        </KeyboardAvoidingView>
      </Modal>
      {/* Off-screen pure QR sticker captured for Download QR */}
      {captureTag && (
        <View
          pointerEvents="none"
          style={styles.captureOffscreen}
        >
          <ViewShot
            ref={stickerRef as never}
            options={{ format: 'png', quality: 1 }}
            style={styles.captureSticker}
          >
            <View style={styles.captureHeader}>
              <Image
                source={require('../assets/images/logo.png')}
                style={styles.captureLogo}
                resizeMode="contain"
              />
              <Text style={styles.captureBrand}>ISOLI</Text>
            </View>
            <QrCodeView value={buildTagQrPayload(captureTag.token)} size={230} showCenterLogo />
          </ViewShot>
        </View>
      )}
      {/* Delete QR Tag Confirmation Sheet */}
      <BottomSheetModal
        visible={Boolean(pendingDeleteTag)}
        onClose={() => setPendingDeleteTag(null)}
        disabled={deleteMutation.isPending}
      >
        <Text style={styles.confirmTitle} numberOfLines={1}>
          Delete QR Tag
        </Text>
        <Text style={styles.confirmSub}>
          Remove "{pendingDeleteTag?.itemName || 'this tag'}"? Any printed stickers using this code will stop working.
        </Text>

        <Pressable
          disabled={deleteMutation.isPending}
          onPress={() => {
            if (pendingDeleteTag) {
              deleteMutation.mutate(pendingDeleteTag.id);
            }
          }}
          style={[
            styles.confirmDeleteBtn,
            deleteMutation.isPending && styles.btnDisabled,
          ]}
        >
          {deleteMutation.isPending ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={18} color="#FFFFFF" />
              <Text style={styles.confirmDeleteText}>Delete QR Tag</Text>
            </>
          )}
        </Pressable>

        <Pressable
          disabled={deleteMutation.isPending}
          onPress={() => setPendingDeleteTag(null)}
          style={styles.modalCloseBtn}
        >
          <Text style={styles.modalCloseText}>Cancel</Text>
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
  addBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: ISOLI_THEME.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  listContent: {
    padding: ISOLI_THEME.spacing.md,
    gap: 12,
  },
  emptyWrap: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 10,
  },
  emptyCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 6,
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: ISOLI_THEME.radius.md,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  tagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  tagRowPressed: {
    opacity: 0.9,
  },
  tagInfo: {
    flex: 1,
    gap: 3,
  },
  tagHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  tagTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  tagCategory: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
  },
  tagDetail: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
  },
  tagNote: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textMuted,
    lineHeight: 16,
  },
  rowActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 6,
  },
  rowLeftActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  printLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  printLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
  },
  editLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  editLinkText: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalBackdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
  },
  backdropTap: {
    flex: 1,
  },
  previewCard: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 20,
    padding: 22,
    alignItems: 'center',
  },
  previewEyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.2,
    color: ISOLI_THEME.colors.primary,
  },
  previewName: {
    fontSize: 20,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
    marginTop: 4,
    textAlign: 'center',
  },
  previewCat: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 2,
  },
  previewQrWrap: {
    marginVertical: 16,
  },
  previewDetail: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textPrimary,
    fontWeight: '600',
    textAlign: 'center',
  },
  previewNote: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: 4,
  },
  modalPrimaryBtn: {
    width: '100%',
    marginTop: 16,
    height: 46,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  modalPrimaryText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  modalSecondaryBtn: {
    width: '100%',
    marginTop: 8,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  modalSecondaryText: {
    color: ISOLI_THEME.colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  modalCloseBtn: {
    width: '100%',
    marginTop: 8,
    height: 42,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    fontSize: 14,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  sheetOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheetCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
    maxHeight: '85%',
  },
  sheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    backgroundColor: ISOLI_THEME.colors.border,
    alignSelf: 'center',
    marginBottom: 12,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 8,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
    marginTop: 10,
    marginBottom: 4,
  },
  input: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    backgroundColor: ISOLI_THEME.colors.background,
    color: ISOLI_THEME.colors.textPrimary,
  },
  textArea: {
    minHeight: 68,
    textAlignVertical: 'top',
  },
  btnDisabled: {
    opacity: 0.55,
  },
  captureOffscreen: {
    position: 'absolute',
    left: 0,
    top: 0,
    opacity: 0.01,
    zIndex: -1,
  },
  captureSticker: {
    backgroundColor: '#FFFFFF',
    padding: 24,
    borderRadius: 18,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  captureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  captureLogo: {
    width: 38,
    height: 38,
  },
  captureBrand: {
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: 3,
    color: ISOLI_THEME.colors.primary,
  },
  confirmSheetCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  confirmTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    textAlign: 'center',
  },
  confirmSub: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
    textAlign: 'center',
    marginTop: 5,
    marginBottom: 18,
    lineHeight: 18,
  },
  confirmDeleteBtn: {
    height: 48,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.danger,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  confirmDeleteText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
