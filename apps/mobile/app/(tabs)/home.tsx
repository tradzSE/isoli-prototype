import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import {
  FlatList,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ISOLI_THEME, type ReportItem, type ReportType } from '@isoli/shared';
import { AnimatedPressableCard } from '../../components/AnimatedPressableCard';
import { ReportCardSkeletonList } from '../../components/Skeleton';
import { categoriesApi, reportsApi, resolveMediaUrl } from '../../services/api';

function formatShortDate(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfDate = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const diffDays = Math.round(
    (startOfToday.getTime() - startOfDate.getTime()) / (1000 * 60 * 60 * 24)
  );
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

export default function HomeScreen() {
  const router = useRouter();
  const [selectedType, setSelectedType] = useState<'ALL' | ReportType>('ALL');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');
  const [searchText, setSearchText] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  const { data: categoriesData } = useQuery({
    queryKey: ['categories'],
    queryFn: () => categoriesApi.list(),
  });

  const {
    data: reportsData,
    isLoading,
    isRefetching,
    refetch,
  } = useQuery({
    queryKey: ['reports', selectedType, selectedCategoryId, appliedSearch],
    queryFn: () =>
      reportsApi.list({
        type: selectedType === 'ALL' ? undefined : selectedType,
        categoryId: selectedCategoryId || undefined,
        search: appliedSearch || undefined,
        status: 'ACTIVE',
      }),
  });

  const hasActiveFilter =
    selectedType !== 'ALL' || Boolean(selectedCategoryId) || Boolean(appliedSearch);
  const items = reportsData?.items || [];

  function resetAllFilters() {
    setSelectedType('ALL');
    setSelectedCategoryId('');
    setSearchText('');
    setAppliedSearch('');
  }

  function handleSearchChange(text: string) {
    setSearchText(text);
    if (!text.trim() && appliedSearch) {
      setAppliedSearch('');
    }
  }

  function renderReportCard({ item, index }: { item: ReportItem; index: number }) {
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
            <Image source={{ uri: thumb }} style={styles.thumbnail} />
          ) : (
            <View style={styles.thumbnailPlaceholder}>
              <Ionicons name="cube-outline" size={24} color={ISOLI_THEME.colors.textMuted} />
            </View>
          )}

          <View style={styles.cardContent}>
            <View style={styles.cardTopRow}>
              <Text style={styles.itemTitle} numberOfLines={1}>
                {item.itemName}
              </Text>
              <Text
                style={[
                  styles.typeLabel,
                  isLost ? styles.lostText : styles.foundText,
                ]}
              >
                {isLost ? 'Lost' : 'Found'}
              </Text>
            </View>

            <View style={styles.locationRow}>
              <Ionicons
                name="location-outline"
                size={13}
                color={ISOLI_THEME.colors.textMuted}
              />
              <Text style={styles.metaText} numberOfLines={1}>
                {item.locationName}
              </Text>
            </View>

            <Text style={styles.footerMeta} numberOfLines={1}>
              {item.category.name} · {formatShortDate(item.incidentDate)}
            </Text>
          </View>
        </View>
      </AnimatedPressableCard>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['left', 'right']}>
      <View style={styles.filtersContainer}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={17} color={ISOLI_THEME.colors.textMuted} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search items or campus spots..."
            placeholderTextColor={ISOLI_THEME.colors.textMuted}
            value={searchText}
            onChangeText={handleSearchChange}
            onSubmitEditing={() => setAppliedSearch(searchText.trim())}
            returnKeyType="search"
          />
          {searchText.length > 0 && (
            <Pressable
              onPress={() => {
                setSearchText('');
                setAppliedSearch('');
              }}
              hitSlop={8}
            >
              <Ionicons name="close-circle" size={17} color={ISOLI_THEME.colors.textMuted} />
            </Pressable>
          )}
        </View>

        <View style={styles.segmentedRow}>
          {(['ALL', 'LOST', 'FOUND'] as const).map((tab) => {
            const active = selectedType === tab;
            return (
              <Pressable
                key={tab}
                style={[styles.segment, active && styles.segmentActive]}
                onPress={() => setSelectedType(tab)}
              >
                <Text style={[styles.segmentText, active && styles.segmentTextActive]}>
                  {tab === 'ALL' ? 'All' : tab === 'LOST' ? 'Lost' : 'Found'}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipsRow}
        >
          <Pressable
            style={[styles.chip, !selectedCategoryId && styles.chipActive]}
            onPress={() => setSelectedCategoryId('')}
          >
            <Text style={[styles.chipText, !selectedCategoryId && styles.chipTextActive]}>
              All Categories
            </Text>
          </Pressable>
          {(categoriesData?.categories || []).map((cat) => {
            const active = selectedCategoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.chip, active && styles.chipActive]}
                onPress={() => setSelectedCategoryId(active ? '' : cat.id)}
              >
                <Text style={[styles.chipText, active && styles.chipTextActive]}>
                  {cat.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>

      {isLoading ? (
        <ReportCardSkeletonList count={5} />
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          renderItem={renderReportCard}
          contentContainerStyle={styles.listContent}
          keyboardDismissMode="on-drag"
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            items.length > 0 ? (
              <View style={styles.resultsBar}>
                <Text style={styles.resultsCount}>
                  {items.length} {items.length === 1 ? 'active report' : 'active reports'}
                </Text>
                {hasActiveFilter ? (
                  <Pressable onPress={resetAllFilters} hitSlop={8}>
                    <Text style={styles.resetLink}>Reset filters</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : undefined
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefetching}
              onRefresh={() => {
                void refetch();
              }}
            />
          }
          ListEmptyComponent={
            <View style={styles.centered}>
              <View style={styles.emptyIconCircle}>
                <Ionicons
                  name="compass-outline"
                  size={34}
                  color={ISOLI_THEME.colors.primary}
                />
              </View>
              <Text style={styles.emptyTitle}>
                {hasActiveFilter ? 'No matching reports' : 'No active reports yet'}
              </Text>
              <Text style={styles.emptyBody}>
                {hasActiveFilter
                  ? 'Try clearing your search or switching filters.'
                  : 'Lost or found something on campus? Post the first report.'}
              </Text>
              <Pressable
                style={styles.emptyCta}
                onPress={() => {
                  if (hasActiveFilter) {
                    resetAllFilters();
                  } else {
                    router.navigate('/(tabs)/post');
                  }
                }}
              >
                <Text style={styles.emptyCtaText}>
                  {hasActiveFilter ? 'Clear Filters' : 'Post a Report'}
                </Text>
              </Pressable>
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
  filtersContainer: {
    backgroundColor: ISOLI_THEME.colors.surface,
    paddingHorizontal: ISOLI_THEME.spacing.md,
    paddingTop: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: ISOLI_THEME.colors.border,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 42,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: ISOLI_THEME.colors.background,
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: ISOLI_THEME.colors.textPrimary,
  },
  segmentedRow: {
    flexDirection: 'row',
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 3,
    marginBottom: 10,
  },
  segment: {
    flex: 1,
    paddingVertical: 7,
    alignItems: 'center',
    borderRadius: ISOLI_THEME.radius.sm,
  },
  segmentActive: {
    backgroundColor: ISOLI_THEME.colors.surface,
  },
  segmentText: {
    fontSize: 13,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textSecondary,
  },
  segmentTextActive: {
    color: ISOLI_THEME.colors.primary,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: ISOLI_THEME.radius.full,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
    backgroundColor: ISOLI_THEME.colors.surface,
  },
  chipActive: {
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    borderColor: ISOLI_THEME.colors.primary,
  },
  chipText: {
    fontSize: 12,
    color: ISOLI_THEME.colors.textSecondary,
    fontWeight: '500',
  },
  chipTextActive: {
    color: ISOLI_THEME.colors.primary,
    fontWeight: '700',
  },
  listContent: {
    padding: ISOLI_THEME.spacing.md,
    paddingBottom: 28,
    gap: 10,
  },
  resultsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  resultsCount: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.textMuted,
  },
  resetLink: {
    fontSize: 12,
    fontWeight: '600',
    color: ISOLI_THEME.colors.primary,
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
  thumbnail: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
  },
  thumbnailPlaceholder: {
    width: 76,
    height: 76,
    borderRadius: 12,
    backgroundColor: ISOLI_THEME.colors.surfaceMuted,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    flex: 1,
    gap: 4,
  },
  cardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  typeLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  lostText: {
    color: ISOLI_THEME.colors.danger,
  },
  foundText: {
    color: ISOLI_THEME.colors.primary,
  },
  itemTitle: {
    flex: 1,
    fontSize: 15,
    fontWeight: '700',
    color: ISOLI_THEME.colors.textPrimary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    flex: 1,
    fontSize: 13,
    color: ISOLI_THEME.colors.textSecondary,
  },
  footerMeta: {
    fontSize: 11.5,
    color: ISOLI_THEME.colors.textMuted,
    marginTop: 1,
  },
  centered: {
    paddingVertical: 56,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: ISOLI_THEME.colors.primaryLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: {
    fontSize: 16,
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
    marginTop: 8,
    backgroundColor: ISOLI_THEME.colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  emptyCtaText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
