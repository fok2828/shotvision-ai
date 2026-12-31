import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { OutcomeType, ShotMetrics } from '../../types/analysis';
import { computeZoneBreakdown } from '../../utils/analytics';

interface Props {
  outcomeCounts: Record<OutcomeType, number>;
  totalShots: number;
  shots: ShotMetrics[];
}

const ITEMS: { key: OutcomeType; label: string; color: string }[] = [
  { key: 'swish', label: '空心 (Swish)', color: '#22C55E' },
  { key: 'bank', label: '打板 (Bank)', color: '#38BDF8' },
  { key: 'rim_miss', label: '彈框 (Rim Miss)', color: '#F59E0B' },
  { key: 'airball', label: '麵包 (Airball)', color: '#EF4444' },
];

export const OutcomeBreakdownChart: React.FC<Props> = ({ outcomeCounts, totalShots, shots }) => {
  const zones = computeZoneBreakdown(shots);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>進球類型與區域命中率分析</Text>
      <Text style={styles.subtitle}>空心 / 打板 / 彈框 / Airball 佔比與球場分區統計</Text>

      {/* Stacked horizontal bar */}
      <View style={styles.stackedBar}>
        {ITEMS.map((item) => {
          const count = outcomeCounts[item.key] || 0;
          const pct = totalShots > 0 ? (count / totalShots) * 100 : 0;
          if (pct <= 0) return null;
          return <View key={item.key} style={{ width: `${pct}%`, backgroundColor: item.color, height: '100%' }} />;
        })}
      </View>

      <View style={styles.rows}>
        {ITEMS.map((item) => {
          const count = outcomeCounts[item.key] || 0;
          const pct = totalShots > 0 ? Math.round((count / totalShots) * 100) : 0;
          return (
            <View key={item.key} style={styles.row}>
              <View style={styles.rowLeft}>
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <Text style={styles.rowLabel}>{item.label}</Text>
              </View>
              <Text style={styles.rowValue}>
                {count} 球 ({pct}%)
              </Text>
            </View>
          );
        })}
      </View>

      {zones.length > 0 && (
        <View style={styles.zoneSection}>
          <Text style={styles.zoneHeader}>球場分區進球率</Text>
          {zones.map((z) => (
            <View key={z.zoneName} style={styles.zoneRow}>
              <Text style={styles.zoneName}>{z.zoneName}</Text>
              <Text style={styles.zoneStat}>
                {z.made}/{z.attempts} ({z.fgPct}%)
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#161B22',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  title: { color: '#F9FAFB', fontSize: 16, fontWeight: '700' },
  subtitle: { color: '#9CA3AF', fontSize: 12, marginTop: 2, marginBottom: 12 },
  stackedBar: {
    height: 14,
    borderRadius: 7,
    backgroundColor: '#21262D',
    flexDirection: 'row',
    overflow: 'hidden',
    marginBottom: 14,
  },
  rows: { gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rowLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  rowLabel: { color: '#D1D5DB', fontSize: 13 },
  rowValue: { color: '#F9FAFB', fontSize: 13, fontWeight: '600' },
  zoneSection: { marginTop: 16, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#30363D', gap: 6 },
  zoneHeader: { color: '#9CA3AF', fontSize: 12, fontWeight: '700', marginBottom: 4 },
  zoneRow: { flexDirection: 'row', justifyContent: 'space-between' },
  zoneName: { color: '#D1D5DB', fontSize: 13 },
  zoneStat: { color: '#38BDF8', fontSize: 13, fontWeight: '600' },
});
