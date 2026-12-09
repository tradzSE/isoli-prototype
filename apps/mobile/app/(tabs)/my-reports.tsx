import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ClaimItem, type ReportItem } from '@isoli/shared';
import { AnimatedPressableCard } from '../../components/AnimatedPressableCard';
import { ReportCardSkeletonList } from '../../components/Skeleton';
import { claimsApi, reportsApi, resolveMediaUrl } from '../../services/api';

type ActivityTab = 'REPORTS' | 'MY_CLAIMS' | 'RECEIVED_CLAIMS';

function formatStatusLabel(status: string): string {
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function getStatusColor(status: string, type?: 'LOST' | 'FOUND'): string {
  switch (status) {
    case 'COMPLETED':
    case 'RECOVERED':
      return ISOLI_THEME.colors.success;
    case 'PENDING':
    case 'CLAIMED':
      return ISOLI_THEME.colors.warning;
    case 'REJECTED':
    case 'WITHDRAWN':
    case 'CLOSED':
    case 'REMOVED':
      return ISOLI_THEME.colors.danger;
    case 'ACCEPTED':
      return ISOLI_THEME.colors.primary;
    case 'ACTIVE':
    default:
      if (type === 'LOST') return ISOLI_THEME.colors.danger;
      if (type === 'FOUND') return ISOLI_THEME.colors.primary;
      return ISOLI_THEME.colors.textSecondary;
  }
}

export default function MyReportsScreen() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ActivityTab>('REPORTS');

  const reportsQuery = useQuery({
    queryKey: ['reports', 'mine'],
    queryFn: () => reportsApi.list({ mine: true }),
  });

  const myClaimsQuery = useQuery({
    queryKey: ['claims', 'mine'],
    queryFn: () => claimsApi.listMine(),
  });

  const receivedClaimsQuery = useQuery({
    queryKey: ['claims', 'received'],
    queryFn: () => claimsApi.listReceived(),
  });

  function renderReportItem({ item, index }: { item: ReportItem; index: number }) {
    const thumb = resolveMediaUrl(item.photoUrl);
    const isLost = item.type === 'LOST';

    return (
      <AnimatedPressableCard
        style={styles.card}
        index={index}
        onPress={() => router.push(`/reports/${item.id}`)}
      >
        <View style={styles.cardRow}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.thumb} />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Ionicons name="cube-outline" size={24} color={ISOLI_THEME.colors.textMuted} />
            </View>
          )}

          <View style={styles.cardContent}>
            <View style={styles.topRow}>
              <Text style={styles.title} numberOfLines={1}>
                {item.itemName}
              </Text>
              <Text style={[styles.statusText, { color: getStatusColor(item.status, item.type) }]}>
                {formatStatusLabel(item.status)}
              </Text>
            </View>

            <View style={styles.metaRow}>
              <Ionicons
                name="location-outline"
                size={13}
                color={ISOLI_THEME.colors.textMuted}
              />
              <Text style={styles.meta} numberOfLines={1}>
                {item.locationName}
              </Text>
            </View>

            <Text style={styles.dateText}>
              {isLost ? 'Lost' : 'Found'} · {item.category.name} • {new Date(item.incidentDate).toLocaleDateString()}
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={18}
            color={ISOLI_THEME.colors.textMuted}
          />
        </View>
      </AnimatedPressableCard>
    );
  }

  function renderClaimItem({ item, index }: { item: ClaimItem; index: number }) {
    const thumb = resolveMediaUrl(item.report.photoUrl);
    const isMyClaim = activeTab === 'MY_CLAIMS';

    return (
      <AnimatedPressableCard
        style={styles.card}
        index={index}
        onPress={() => router.push(`/claims/${item.id}`)}
      >
        <View style={styles.cardRow}>
          {thumb ? (
            <Image source={{ uri: thumb }} style={styles.thumb} />
          ) : (
            <View style={styles.thumbPlaceholder}>
              <Ionicons name="hand-left-outline" size={22} color={ISOLI_THEME.colors.primary} />
            </View>
          )}

          <View style={styles.cardContent}>
            <View style={styles.topRow}>
              <Text style={styles.title} numberOfLines={1}>
                {item.report.itemName}
              </Text>
              <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
                {formatStatusLabel(item.status)}
              </Text>
            </View>

            <Text style={styles.meta} numberOfLines={1}>
              {isMyClaim
                ? `Owner: ${item.report.author.displayName}`
                : `Claimant: ${item.claimant.displayName}`}
            </Text>

            <Text style={styles.dateText}>
              Tap to open chat &amp; handover • {new Date(item.updatedAt).toLocaleDateString()}
            </Text>
          </View>

          <Ionicons
            name="chevron-forward"
            size={18}
            color={ISOLI_THEME.colors.textMuted}
          />
        </View>
      </AnimatedPressableCard>
    );
  }

  const isLoading =
    activeTab === 'REPORTS'
      ? reportsQuery.isLoading
      : activeTab === 'MY_CLAIMS'
        ? myClaimsQuery.isLoading
        : receivedClaimsQuery.isLoading;

  const reportsCount = reportsQuery.data?.items.length ?? 0;
  const myClaimsCount = myClaimsQuery.data?.claims.length ?? 0;
  const receivedCount = receivedClaimsQuery.data?.claims.length ?? 0;

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.tabBar}>
        {(
          [
            { key: 'REPORTS', label: `Reports (${reportsCount})` },
            { key: 'MY_CLAIMS', label: `My Claims (${myClaimsCount})` },
            { key: 'RECEIVED_CLAIMS', label: `Received (${receivedCount})` },
          ] as const
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <Pressable
              key={tab.key}
              style={[styles.tabPill, active && styles.tabPillActive]}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, active && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <ReportCardSkeletonList count={4} />
      ) : activeTab === 'REPORTS' ? (
        <FlatList
          data={reportsQuery.data?.items || []}
          keyExtractor={(item) => item.id}
          renderItem={renderReportItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={reportsQuery.isRefetching}
              onRefresh={() => {
                void reportsQuery.refetch();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <View style={styles.emptyCircle}>
                <Ionicons name="document-text-outline" size={32} color={ISOLI_THEME.colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No reports submitted yet</Text>
              <Text style={styles.emptyBody}>
                Tap the + button below to publish a lost or found report.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={
            activeTab === 'MY_CLAIMS'
              ? myClaimsQuery.data?.claims || []
              : receivedClaimsQuery.data?.claims || []
          }
          keyExtractor={(item) => item.id}
          renderItem={renderClaimItem}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl
              refreshing={
                activeTab === 'MY_CLAIMS'
                  ? myClaimsQuery.isRefetching
                  : receivedClaimsQuery.isRefetching
              }
              onRefresh={() => {
                if (activeTab === 'MY_CLAIMS') {
                  void myClaimsQuery.refetch();
                } else {
                  void receivedClaimsQuery.refetch();
                }
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <View style={styles.emptyCircle}>
                <Ionicons name="hand-left-outline" size={32} color={ISOLI_THEME.colors.primary} />
              </View>
              <Text style={styles.emptyTitle}>No claims yet</Text>
              <Text style={styles.emptyBody}>
                {activeTab === 'MY_CLAIMS'
                  ? 'Claims you submit on found items will appear here.'
                  : 'Incoming ownership claims on your found items will appear here.'}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ISOLI_THEME.colors.background,
  },
  tabBar: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingVertical: 12,
    backgroundColor: ISOLI_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  tabPill: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: ISOLI_THEME.radius.full,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    alignItems: 'center',
  },
  tabPillActive: {
    backgroundColor: ISOLI_THEME.colors.primary,
  },
  tabText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  list: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 120,
    gap: 10,
  },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  thumb: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  thumbPlaceholder: {
    width: 72,
    height: 72,
    borderRadius: 10,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
    gap: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textMuted,
  },
  title: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  meta: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
    flex: 1,
  },
  dateText: {
    fontSize: 11,
    color: ISOLI_THEME.colors.textMuted,
  },
  centered: {
    padding: 48,
    alignItems: 'center',
    gap: 8,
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
    fontSize: 16,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  emptyBody: {
    fontSize: 13,
    color: ISOLI_THEME.colors.textMuted,
    textAlign: 'center',
  },
});
