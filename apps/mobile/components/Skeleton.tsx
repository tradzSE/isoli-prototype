import { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import { ISOLI_THEME } from '@isoli/shared';

interface SkeletonBoxProps {
  width: DimensionValue;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle>;
}

export function SkeletonBox({
  width,
  height,
  borderRadius = 8,
  style,
}: SkeletonBoxProps) {
  const opacity = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.9,
          duration: 650,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.45,
          duration: 650,
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [opacity]);

  return (
    <Animated.View
      style={[
        {
          width,
          height,
          borderRadius,
          backgroundColor: ISOLI_THEME.colors.border,
          opacity,
        },
        style,
      ]}
    />
  );
}

export function ReportCardSkeletonList({ count = 4 }: { count?: number }) {
  return (
    <View style={styles.list}>
      {Array.from({ length: count }).map((_, idx) => (
        <View key={idx} style={styles.card}>
          <View style={styles.row}>
            <SkeletonBox width={78} height={78} borderRadius={8} />
            <View style={styles.col}>
              <View style={styles.badgeRow}>
                <SkeletonBox width={48} height={18} borderRadius={6} />
                <SkeletonBox width={90} height={14} borderRadius={6} />
              </View>
              <SkeletonBox width="85%" height={18} />
              <SkeletonBox width="65%" height={14} />
              <SkeletonBox width="35%" height={12} />
            </View>
          </View>
        </View>
      ))}
    </View>
  );
}

export function ReportDetailSkeleton() {
  return (
    <View style={styles.detail}>
      <SkeletonBox width={64} height={18} style={{ marginBottom: 14 }} />
      <SkeletonBox width="100%" height={220} borderRadius={12} style={{ marginBottom: 16 }} />
      <View style={[styles.badgeRow, { marginBottom: 10 }]}>
        <SkeletonBox width={54} height={22} borderRadius={6} />
        <SkeletonBox width={68} height={22} borderRadius={6} />
      </View>
      <SkeletonBox width="75%" height={26} style={{ marginBottom: 16 }} />
      <View style={styles.card}>
        <SkeletonBox width="40%" height={12} style={{ marginBottom: 8 }} />
        <SkeletonBox width="80%" height={16} style={{ marginBottom: 14 }} />
        <SkeletonBox width="35%" height={12} style={{ marginBottom: 8 }} />
        <SkeletonBox width="50%" height={16} />
      </View>
    </View>
  );
}

export function ClaimChatSkeleton() {
  return (
    <View style={styles.detail}>
      <View style={[styles.card, { marginBottom: 16 }]}>
        <SkeletonBox width="60%" height={20} style={{ marginBottom: 10 }} />
        <SkeletonBox width="90%" height={14} style={{ marginBottom: 6 }} />
        <SkeletonBox width="70%" height={14} />
      </View>
      <SkeletonBox width="65%" height={46} borderRadius={16} style={{ marginBottom: 10 }} />
      <SkeletonBox
        width="60%"
        height={46}
        borderRadius={16}
        style={{ alignSelf: 'flex-end', marginBottom: 10 }}
      />
      <SkeletonBox width="55%" height={46} borderRadius={16} />
    </View>
  );
}

const styles = StyleSheet.create({
  list: {
    padding: ISOLI_THEME.spacing.md,
    gap: 12,
  },
  detail: {
    padding: ISOLI_THEME.spacing.md,
  },
  card: {
    backgroundColor: ISOLI_THEME.colors.surface,
    borderRadius: ISOLI_THEME.radius.md,
    padding: 12,
    borderWidth: 1,
    borderColor: ISOLI_THEME.colors.border,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 6,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
  },
});
