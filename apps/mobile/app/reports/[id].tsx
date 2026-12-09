import { useState } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ModerationReason } from '@isoli/shared';
import { BottomSheetModal } from '../../components/BottomSheetModal';
import { ReportDetailSkeleton } from '../../components/Skeleton';
import { claimsApi, moderationApi, reportsApi, resolveMediaUrl } from '../../services/api';
import { useAuth } from '../../stores/authStore';

export default function ReportDetailScreen() {
  const { id, created } = useLocalSearchParams<{ id: string; created?: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const { user } = useAuth();

  const [claimModalOpen, setClaimModalOpen] = useState(false);
  const [proofDescription, setProofDescription] = useState('');
  const [claimError, setClaimError] = useState<string | null>(null);
  const [flagStatus, setFlagStatus] = useState<string | null>(null);

  const { data, isLoading, error } = useQuery({
    queryKey: ['report', id],
    queryFn: () => reportsApi.getById(String(id)),
    enabled: Boolean(id),
  });

  const closeMutation = useMutation({
    mutationFn: () => reportsApi.close(String(id)),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['report', id] });
      queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
  });

  const claimMutation = useMutation({
    mutationFn: () =>
      claimsApi.create({
        reportId: String(id),
        proofDescription,
      }),
    onSuccess: (res) => {
      setClaimModalOpen(false);
      setProofDescription('');
      queryClient.invalidateQueries({ queryKey: ['report', id] });
      queryClient.invalidateQueries({ queryKey: ['claims'] });
      router.push(`/claims/${res.claim.id}`);
    },
    onError: (err) => {
      setClaimError(err instanceof Error ? err.message : 'Unable to submit claim');
    },
  });

  const flagMutation = useMutation({
    mutationFn: (reason: ModerationReason) =>
      moderationApi.create({
        targetType: 'REPORT',
        targetReportId: String(id),
        reason,
      }),
    onSuccess: () => setFlagStatus('Listing reported for administrator review.'),
    onError: (err) => setFlagStatus(err instanceof Error ? err.message : 'Unable to report'),
  });

  function handleBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(tabs)/home');
    }
  }

  if (isLoading) {
    return (
      <SafeAreaView style={[styles.container, { paddingTop: insets.top }]}>
        <ReportDetailSkeleton />
      </SafeAreaView>
    );
  }

  if (error || !data?.report) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.errorText}>Report could not be loaded.</Text>
        <Pressable onPress={handleBack} style={styles.backLink}>
          <Text style={styles.backLinkText}>Go Back</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  const report = data.report;
  const photo = resolveMediaUrl(report.photoUrl);
  const isOwner = user?.id === report.author.id;
  const existingClaim = report.myClaim;
  const canClaim = !isOwner && !existingClaim && report.type === 'FOUND' && report.status === 'ACTIVE';

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right', 'bottom']}>
      <View style={[styles.topBar, { paddingTop: Math.max(insets.top, 10) + 6 }]}>
        <Pressable onPress={handleBack} style={styles.backButton} hitSlop={10}>
          <Ionicons name="arrow-back" size={20} color={ISOLI_THEME.colors.primary} />
          <Text style={styles.backButtonText}>Back</Text>
        </Pressable>
        <Text style={styles.topBarTitle}>Report Details</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {created === 'true' && (
          <View style={styles.successBanner}>
            <Ionicons name="checkmark-circle" size={18} color={ISOLI_THEME.colors.primary} />
            <Text style={styles.successBannerText}>
              Report published! It is now live on Discover and the Campus Map.
            </Text>
          </View>
        )}

        {photo && <Image source={{ uri: photo }} style={styles.photo} />}

        <View style={styles.badgeRow}>
          <Text style={styles.metaSubText}>
            <Text
              style={{
                color:
                  report.type === 'LOST'
                    ? ISOLI_THEME.colors.danger
                    : ISOLI_THEME.colors.primary,
              }}
            >
              {report.type === 'LOST' ? 'Lost' : 'Found'}
            </Text>
            {' · '}
            <Text
              style={{
                color:
                  report.status === 'RECOVERED'
                    ? ISOLI_THEME.colors.success
                    : report.status === 'CLAIMED'
                    ? ISOLI_THEME.colors.warning
                    : report.status === 'REMOVED' || report.status === 'CLOSED'
                    ? ISOLI_THEME.colors.danger
                    : ISOLI_THEME.colors.primary,
              }}
            >
              {report.status.charAt(0) + report.status.slice(1).toLowerCase().replace(/_/g, ' ')}
            </Text>
            {' · '}
            {report.category.name}
          </Text>
        </View>

        <Text style={styles.title}>{report.itemName}</Text>

        <View style={styles.metaCard}>
          <Text style={styles.metaLabel}>Location</Text>
          <Text style={styles.metaValue}>{report.locationName}</Text>

          <Text style={styles.metaLabel}>
            {report.type === 'LOST' ? 'Date Lost' : 'Date Found'}
          </Text>
          <Text style={styles.metaValue}>
            {new Date(report.incidentDate).toLocaleDateString()}
          </Text>

          <Text style={styles.metaLabel}>Posted By</Text>
          <Text style={styles.metaValue}>{report.author.displayName}</Text>
        </View>

        <Text style={styles.sectionTitle}>Description</Text>
        <Text style={styles.description}>{report.description}</Text>

        {existingClaim && (
          <Pressable
            style={[
              styles.claimButton,
              existingClaim.status === 'PENDING' && styles.pendingClaimButton,
            ]}
            onPress={() => router.push(`/claims/${existingClaim.id}`)}
          >
            <Text style={styles.claimButtonText}>
              View Your Claim ({existingClaim.status})
            </Text>
          </Pressable>
        )}

        {canClaim && (
          <Pressable
            style={styles.claimButton}
            onPress={() => {
              setClaimError(null);
              setClaimModalOpen(true);
            }}
          >
            <Text style={styles.claimButtonText}>Claim This Item</Text>
          </Pressable>
        )}

        {created === 'true' && (
          <Pressable
            style={styles.claimButton}
            onPress={() => router.replace('/(tabs)/home')}
          >
            <Text style={styles.claimButtonText}>Back to Discover Feed</Text>
          </Pressable>
        )}

        {isOwner && report.status === 'ACTIVE' && (
          <Pressable
            style={styles.closeButton}
            onPress={() => closeMutation.mutate()}
            disabled={closeMutation.isPending}
          >
            <Text style={styles.closeButtonText}>
              {closeMutation.isPending ? 'Closing...' : 'Mark as Closed'}
            </Text>
          </Pressable>
        )}

        {!isOwner && (
          <Pressable
            style={styles.flagButton}
            onPress={() => flagMutation.mutate('INAPPROPRIATE_LISTING')}
            disabled={flagMutation.isPending}
          >
            <Text style={styles.flagButtonText}>
              {flagStatus || 'Report Inappropriate Listing'}
            </Text>
          </Pressable>
        )}
      </ScrollView>

      <BottomSheetModal
        visible={claimModalOpen}
        onClose={() => setClaimModalOpen(false)}
        avoidKeyboard
        disabled={claimMutation.isPending}
      >
        <Text style={styles.modalTitle}>Claim This Item</Text>
        <Text style={styles.modalSubtitle}>
          Provide private identifying details (e.g., serial number, contents, unique marks).
          This is only visible to the report owner.
        </Text>

        <TextInput
          style={styles.modalInput}
          placeholder="Describe private proof of ownership..."
          multiline
          numberOfLines={4}
          textAlignVertical="top"
          value={proofDescription}
          onChangeText={setProofDescription}
        />

        {claimError && <Text style={styles.modalError}>{claimError}</Text>}

        <View style={styles.modalActions}>
          <Pressable
            style={styles.modalCancel}
            onPress={() => setClaimModalOpen(false)}
          >
            <Text style={styles.modalCancelText}>Cancel</Text>
          </Pressable>
          <Pressable
            style={styles.modalSubmit}
            onPress={() => {
              setClaimError(null);
              claimMutation.mutate();
            }}
            disabled={claimMutation.isPending}
          >
            <Text style={styles.modalSubmitText}>
              {claimMutation.isPending ? 'Submitting...' : 'Submit Claim'}
            </Text>
          </Pressable>
        </View>
      </BottomSheetModal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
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
  topBarTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  content: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 48,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    width: 60,
  },
  backButtonText: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
    fontSize: 14,
  },
  successBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 12,
    marginBottom: 14,
  },
  successBannerText: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primaryDark,
  },
  photo: {
    width: '100%',
    height: 220,
    borderRadius: ISOLI_THEME.radius.md,
    marginBottom: 14,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  metaSubText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 14,
  },
  metaCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 14,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    marginBottom: 16,
  },
  metaLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textMuted,
    marginTop: 6,
  },
  metaValue: {
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 6,
  },
  description: {
    fontSize: 14,
    lineHeight: 21,
    color: ISOLI_THEME.colors.textSecondary,
    marginBottom: 24,
  },
  claimButton: {
    backgroundColor: ISOLI_THEME.colors.primary,
    borderRadius: ISOLI_THEME.radius.md,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  pendingClaimButton: {
    backgroundColor: ISOLI_THEME.colors.accent,
  },
  claimButtonText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 15,
  },
  closeButton: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.danger,
    borderRadius: ISOLI_THEME.radius.md,
    paddingVertical: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: ISOLI_THEME.colors.danger,
    fontWeight: '700',
    fontSize: 14,
  },
  flagButton: {
    marginTop: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  flagButtonText: {
    color: ISOLI_THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  errorText: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 15,
    marginBottom: 10,
  },
  backLink: {
    padding: 8,
  },
  backLinkText: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: ISOLI_THEME.spacing.lg,
  },
  modalCard: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.lg,
    padding: ISOLI_THEME.spacing.lg,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
    marginBottom: 6,
  },
  modalSubtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: ISOLI_THEME.colors.textSecondary,
    marginBottom: 12,
  },
  modalInput: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 12,
    minHeight: 100,
    fontSize: 14,
    marginBottom: 10,
  },
  modalError: {
    color: ISOLI_THEME.colors.danger,
    fontSize: 12,
    marginBottom: 10,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  modalCancel: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  modalCancelText: {
    color: ISOLI_THEME.colors.textSecondary,
    fontWeight: '600',
  },
  modalSubmit: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: ISOLI_THEME.radius.md,
  },
  modalSubmitText: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
