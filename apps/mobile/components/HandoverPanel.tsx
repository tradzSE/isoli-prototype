import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { ISOLI_THEME, type ClaimItem } from '@isoli/shared';
import { handoversApi } from '../services/api';

interface HandoverPanelProps {
  claim: ClaimItem;
  isReportOwner: boolean;
}

export function HandoverPanel({ claim, isReportOwner }: HandoverPanelProps) {
  const queryClient = useQueryClient();
  const [selectedLocId, setSelectedLocId] = useState<string>('');
  const [customLoc, setCustomLoc] = useState('');
  const [generatedCode, setGeneratedCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState('');
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  async function handleCopyCode(code: string) {
    await Clipboard.setStringAsync(code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 1800);
  }

  const locationsQuery = useQuery({
    queryKey: ['handover-locations'],
    queryFn: () => handoversApi.getLocations(),
  });

  const handoverQuery = useQuery({
    queryKey: ['handover', claim.id],
    queryFn: () => handoversApi.getByClaim(claim.id),
    refetchInterval: 5000,
  });

  const initiateMutation = useMutation({
    mutationFn: () =>
      handoversApi.initiate({
        claimId: claim.id,
        handoverLocationId: customLoc.trim()
          ? undefined
          : selectedLocId || locationsQuery.data?.locations[0]?.id,
        customLocationName: customLoc.trim() || undefined,
      }),
    onSuccess: (res) => {
      setError(null);
      if (res.verificationCode) {
        setGeneratedCode(res.verificationCode);
      }
      queryClient.invalidateQueries({ queryKey: ['handover', claim.id] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to initiate handover'),
  });

  const issueCodeMutation = useMutation({
    mutationFn: (handoverId: string) => handoversApi.issueCode(handoverId),
    onSuccess: (res) => {
      setError(null);
      setGeneratedCode(res.verificationCode);
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Unable to generate code'),
  });

  const verifyCodeMutation = useMutation({
    mutationFn: (handoverId: string) => handoversApi.verifyCode(handoverId, codeInput),
    onSuccess: () => {
      setError(null);
      setCodeInput('');
      queryClient.invalidateQueries({ queryKey: ['handover', claim.id] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Verification failed'),
  });

  const confirmMutation = useMutation({
    mutationFn: (handoverId: string) => handoversApi.confirm(handoverId),
    onSuccess: () => {
      setError(null);
      queryClient.invalidateQueries({ queryKey: ['handover', claim.id] });
      queryClient.invalidateQueries({ queryKey: ['claim', claim.id] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Confirmation failed'),
  });

  const disputeMutation = useMutation({
    mutationFn: (handoverId: string) => handoversApi.dispute(handoverId, disputeReason),
    onSuccess: () => {
      setError(null);
      setDisputeOpen(false);
      setDisputeReason('');
      queryClient.invalidateQueries({ queryKey: ['handover', claim.id] });
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Dispute failed'),
  });

  if (handoverQuery.isLoading) {
    return (
      <View style={styles.card}>
        <ActivityIndicator color={ISOLI_THEME.colors.primary} />
      </View>
    );
  }

  const handover = handoverQuery.data?.handover;

  return (
    <View style={styles.card}>
      <View style={styles.safetyRow}>
        <Ionicons name="shield-checkmark-outline" size={16} color={ISOLI_THEME.colors.primary} />
        <Text style={styles.safetyText}>
          Meet in a public campus spot. Never share your home address.
        </Text>
      </View>

      {!handover ? (
        <View>
          <Text style={styles.sectionTitle}>Arrange Safe Handover</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsRow}
          >
            {(locationsQuery.data?.locations || []).map((loc) => {
              const active =
                !customLoc.trim() &&
                (selectedLocId || locationsQuery.data?.locations[0]?.id) === loc.id;
              return (
                <Pressable
                  key={loc.id}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => {
                    setCustomLoc('');
                    setSelectedLocId(loc.id);
                  }}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {loc.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <TextInput
            style={styles.input}
            placeholder="Or enter another safe meeting spot..."
            value={customLoc}
            onChangeText={setCustomLoc}
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <Pressable
            style={styles.primaryBtn}
            onPress={() => initiateMutation.mutate()}
            disabled={initiateMutation.isPending}
          >
            <Text style={styles.primaryBtnText}>
              {initiateMutation.isPending ? 'Initiating...' : 'Initiate Handover'}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View>
          <View style={styles.statusRow}>
            <Text style={styles.sectionTitle}>Handover Status</Text>
            <Text
              style={[
                styles.statusText,
                {
                  color:
                    handover.status === 'COMPLETED'
                      ? ISOLI_THEME.colors.success
                      : handover.status === 'DISPUTED' || handover.status === 'CANCELLED'
                      ? ISOLI_THEME.colors.danger
                      : handover.status === 'INITIATED'
                      ? ISOLI_THEME.colors.warning
                      : ISOLI_THEME.colors.primary,
                },
              ]}
            >
              {handover.status.charAt(0) +
                handover.status.slice(1).toLowerCase().replace(/_/g, ' ')}
            </Text>
          </View>
          <Text style={styles.locationText}>
            Meeting Spot:{' '}
            {handover.handoverLocation?.name || handover.customLocationName || 'Arranged in chat'}
          </Text>

          {handover.status === 'INITIATED' && !isReportOwner && (
            <View style={styles.codeBox}>
              <Text style={styles.codeLabel}>
                Show this one-time code to the returning party during meetup:
              </Text>
              {generatedCode ? (
                <View style={styles.codeValueWrap}>
                  <Text style={styles.codeValue} selectable>{generatedCode}</Text>
                  <Pressable
                    style={styles.copyCodeBtn}
                    onPress={() => {
                      void handleCopyCode(generatedCode);
                    }}
                    hitSlop={6}
                  >
                    <Ionicons
                      name={copiedCode ? 'checkmark' : 'copy-outline'}
                      size={14}
                      color={ISOLI_THEME.colors.primary}
                    />
                    <Text style={styles.copyCodeText}>
                      {copiedCode ? 'Copied' : 'Copy Code'}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable
                  style={styles.secondaryBtn}
                  onPress={() => issueCodeMutation.mutate(handover.id)}
                  disabled={issueCodeMutation.isPending}
                >
                  <Text style={styles.secondaryBtnText}>
                    {issueCodeMutation.isPending ? 'Generating...' : 'Generate My Handover Code'}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {handover.status === 'INITIATED' && isReportOwner && (
            <View style={styles.verifyBox}>
              <Text style={styles.codeLabel}>
                Enter the 6-character code from the receiving party:
              </Text>
              <View style={styles.verifyRow}>
                <TextInput
                  style={[styles.input, { flex: 1, marginBottom: 0 }]}
                  placeholder="ABC234"
                  autoCapitalize="characters"
                  maxLength={6}
                  value={codeInput}
                  onChangeText={setCodeInput}
                />
                <Pressable
                  style={styles.verifyBtn}
                  onPress={() => verifyCodeMutation.mutate(handover.id)}
                  disabled={verifyCodeMutation.isPending}
                >
                  <Text style={styles.primaryBtnText}>Verify</Text>
                </Pressable>
              </View>
            </View>
          )}

          {handover.status === 'CODE_VERIFIED' && (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmInfo}>
                Code verified! Both parties must confirm completion:
              </Text>
              <Text style={styles.confirmLine}>
                • Owner confirmed: {handover.ownerConfirmedAt ? 'Yes' : 'Pending'}
              </Text>
              <Text style={styles.confirmLine}>
                • Receiver confirmed: {handover.claimantConfirmedAt ? 'Yes' : 'Pending'}
              </Text>

              {((isReportOwner && !handover.ownerConfirmedAt) ||
                (!isReportOwner && !handover.claimantConfirmedAt)) && (
                <Pressable
                  style={[styles.primaryBtn, { marginTop: 10 }]}
                  onPress={() => confirmMutation.mutate(handover.id)}
                  disabled={confirmMutation.isPending}
                >
                  <Text style={styles.primaryBtnText}>
                    {confirmMutation.isPending ? 'Confirming...' : 'Confirm Handover Complete'}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          {handover.status === 'COMPLETED' && (
            <Text style={styles.completedText}>
              Handover completed! Item has been marked as Recovered.
            </Text>
          )}

          {handover.status === 'DISPUTED' && (
            <Text style={styles.disputedText}>
              Disputed: {handover.disputeReason} (Under Administrator Review)
            </Text>
          )}

          {error && <Text style={styles.error}>{error}</Text>}

          {(handover.status === 'INITIATED' || handover.status === 'CODE_VERIFIED') && (
            <View style={{ marginTop: 10 }}>
              {!disputeOpen ? (
                <Pressable onPress={() => setDisputeOpen(true)}>
                  <Text style={styles.disputeLink}>Report an issue / Dispute handover</Text>
                </Pressable>
              ) : (
                <View style={styles.disputeBox}>
                  <TextInput
                    style={styles.input}
                    placeholder="Describe what went wrong..."
                    value={disputeReason}
                    onChangeText={setDisputeReason}
                  />
                  <Pressable
                    style={styles.disputeBtn}
                    onPress={() => disputeMutation.mutate(handover.id)}
                    disabled={disputeMutation.isPending}
                  >
                    <Text style={styles.primaryBtnText}>Submit Dispute</Text>
                  </Pressable>
                </View>
              )}
            </View>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    padding: ISOLI_THEME.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  safetyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    padding: 8,
    borderRadius: 8,
    marginBottom: 10,
  },
  safetyText: {
    fontSize: 11,
    color: ISOLI_THEME.colors.primaryDark,
    flex: 1,
    fontWeight: '600',
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', color: ISOLI_THEME.colors.textPrimary },
  chipsRow: { gap: 8, marginVertical: 8 },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  chipActive: {
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderColor: ISOLI_THEME.colors.primary,
  },
  chipText: { fontSize: 12, color: ISOLI_THEME.colors.textSecondary },
  chipTextActive: { color: ISOLI_THEME.colors.primary, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    marginBottom: 8,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  primaryBtn: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  secondaryBtn: {
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.primary,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 6,
  },
  secondaryBtnText: { color: ISOLI_THEME.colors.primary, fontWeight: '700', fontSize: 12 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  locationText: { fontSize: 12, color: ISOLI_THEME.colors.textSecondary, marginTop: 4 },
  codeBox: {
    marginTop: 10,
    padding: 10,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    borderRadius: 8,
  },
  codeLabel: { fontSize: 12, color: ISOLI_THEME.colors.textSecondary, marginBottom: 4 },
  codeValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 4,
    color: ISOLI_THEME.colors.primary,
    textAlign: 'center',
    marginTop: 4,
  },
  codeValueWrap: {
    alignItems: 'center',
    gap: 8,
  },
  copyCodeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 9999,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  copyCodeText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
  },
  verifyBox: { marginTop: 10 },
  verifyRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  verifyBtn: {
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  confirmBox: { marginTop: 10 },
  confirmInfo: { fontSize: 12, fontWeight: '600', color: ISOLI_THEME.colors.textPrimary },
  confirmLine: { fontSize: 12, color: ISOLI_THEME.colors.textSecondary, marginTop: 2 },
  completedText: {
    marginTop: 8,
    fontSize: 13,
    fontWeight: '700',
    color: ISOLI_THEME.colors.success,
  },
  disputedText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.danger,
  },
  disputeLink: { fontSize: 12, color: ISOLI_THEME.colors.danger, fontWeight: '600' },
  disputeBox: { marginTop: 6 },
  disputeBtn: {
    backgroundColor: ISOLI_THEME.colors.danger,
    paddingVertical: 9,
    borderRadius: 8,
    alignItems: 'center',
  },
  error: { color: ISOLI_THEME.colors.danger, fontSize: 12, marginTop: 6 },
});
