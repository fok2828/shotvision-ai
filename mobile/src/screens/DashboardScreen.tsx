import React, { useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, Modal, StyleSheet } from 'react-native';
import type { SessionSummary, ShotMetrics } from '../types/analysis';
import { CourtShotChart } from '../components/charts/CourtShotChart';
import { ArcDeviationScatter } from '../components/charts/ArcDeviationScatter';
import { BiomechanicsTrendChart } from '../components/charts/BiomechanicsTrendChart';
import { OutcomeBreakdownChart } from '../components/charts/OutcomeBreakdownChart';
import { formatDeviationLabel } from '../utils/analytics';

interface Props {
  summary: SessionSummary;
  shots: ShotMetrics[];
  onBack: () => void;
}

const OUTCOME_LABEL: Record<string, string> = {
  swish: '空心進球 (Swish)',
  bank: '打板進球 (Bank Shot)',
  rim_miss: '彈框不進 (Rim Miss)',
  airball: '麵包球 (Airball)',
};

export const DashboardScreen: React.FC<Props> = ({ summary, shots, onBack }) => {
  const [selectedShot, setSelectedShot] = useState<ShotMetrics | null>(null);

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← 返回列表</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {summary.title}
        </Text>
        <View style={{ width: 64 }} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Top KPI Grid */}
        <View style={styles.kpiGrid}>
          <KpiBox label="進球率 (FG%)" value={`${summary.fg_percentage}%`} sub={`${summary.made_shots}/${summary.total_shots}`} color="#22C55E" />
          <KpiBox label="出手速度" value={`${summary.avg_release_speed}`} sub="m/s" color="#FF6B2C" />
          <KpiBox label="平均弧度" value={`${summary.avg_release_arc}°`} sub="最佳 45-52°" color="#38BDF8" />
          <KpiBox label="手臂角度" value={`${summary.avg_arm_angle}°`} sub="肩肘腕夾角" color="#A78BFA" />
          <KpiBox label="出手/起跳" value={`${summary.avg_release_height_cm}`} sub={`跳 ${summary.avg_jump_height_cm} cm`} color="#FBBF24" />
          <KpiBox label="姿勢穩定度" value={`${summary.form_consistency_score}`} sub="Consistency" color="#34D399" />
        </View>

        <CourtShotChart
          shots={shots}
          selectedShotIndex={selectedShot?.shot_index ?? null}
          onSelectShot={(s) => setSelectedShot(s)}
        />

        <ArcDeviationScatter shots={shots} />

        <BiomechanicsTrendChart shots={shots} />

        <OutcomeBreakdownChart
          outcomeCounts={summary.outcome_counts}
          totalShots={summary.total_shots}
          shots={shots}
        />
      </ScrollView>

      {/* Per-Shot Detail Modal */}
      <Modal visible={selectedShot !== null} transparent animationType="slide">
        <View style={styles.modalBackdrop}>
          {selectedShot && (
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>
                第 #{selectedShot.shot_index} 球詳細分析 ({selectedShot.timestamp_sec}s)
              </Text>
              <Text style={[styles.modalBadge, { color: selectedShot.made ? '#22C55E' : '#EF4444' }]}>
                {OUTCOME_LABEL[selectedShot.outcome_type]}
              </Text>

              <DetailRow label="出手速度" value={`${selectedShot.release_speed_ms} m/s`} />
              <DetailRow label="投籃弧度" value={`${selectedShot.release_arc_deg}°`} />
              <DetailRow label="左右偏移" value={formatDeviationLabel(selectedShot.lateral_deviation_deg, selectedShot.lateral_deviation_direction)} />
              <DetailRow label="出手手臂角度" value={`${selectedShot.arm_angle_deg}°`} />
              <DetailRow label="下蹲膝蓋角度" value={`${selectedShot.knee_bend_deg}°`} />
              <DetailRow label="發力連貫性分數" value={`${selectedShot.kinetic_sync_score} / 100`} />
              <DetailRow label="出手點高度" value={`${selectedShot.release_height_cm} cm`} />
              <DetailRow label="起跳高度" value={`${selectedShot.jump_height_cm} cm`} />
              <DetailRow label="球場座標 (X, Y)" value={`(${selectedShot.court_x}m, ${selectedShot.court_y}m)`} />

              <TouchableOpacity style={styles.closeBtn} onPress={() => setSelectedShot(null)}>
                <Text style={styles.closeBtnText}>關閉</Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </Modal>
    </View>
  );
};

const KpiBox: React.FC<{ label: string; value: string; sub: string; color: string }> = ({
  label,
  value,
  sub,
  color,
}) => (
  <View style={styles.kpiBox}>
    <Text style={styles.kpiLabel}>{label}</Text>
    <Text style={[styles.kpiVal, { color }]}>{value}</Text>
    <Text style={styles.kpiSub}>{sub}</Text>
  </View>
);

const DetailRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <View style={styles.detailRow}>
    <Text style={styles.detailLabel}>{label}</Text>
    <Text style={styles.detailValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117', padding: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  backText: { color: '#38BDF8', fontSize: 14 },
  headerTitle: { color: '#F9FAFB', fontSize: 16, fontWeight: '800', flex: 1, textAlign: 'center' },
  kpiGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 16 },
  kpiBox: {
    width: '31%',
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  kpiLabel: { color: '#9CA3AF', fontSize: 11 },
  kpiVal: { fontSize: 20, fontWeight: '800', marginVertical: 3 },
  kpiSub: { color: '#6B7280', fontSize: 10 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.72)', justifyContent: 'flex-end' },
  modalCard: {
    backgroundColor: '#161B22',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 22,
    borderTopWidth: 1,
    borderColor: '#30363D',
  },
  modalTitle: { color: '#F9FAFB', fontSize: 18, fontWeight: '800' },
  modalBadge: { fontSize: 14, fontWeight: '700', marginTop: 4, marginBottom: 14 },
  detailRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 7,
    borderBottomWidth: 1,
    borderBottomColor: '#21262D',
  },
  detailLabel: { color: '#9CA3AF', fontSize: 14 },
  detailValue: { color: '#F9FAFB', fontSize: 14, fontWeight: '700' },
  closeBtn: { backgroundColor: '#FF6B2C', borderRadius: 12, padding: 14, alignItems: 'center', marginTop: 18 },
  closeBtnText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
});
