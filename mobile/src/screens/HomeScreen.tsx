import React from 'react';
import { View, Text, TouchableOpacity, FlatList, StyleSheet } from 'react-native';
import type { SessionSummary } from '../types/analysis';

interface Props {
  userEmail: string;
  sessions: SessionSummary[];
  onStartNew: () => void;
  onSelectSession: (session: SessionSummary) => void;
  onLogout: () => void;
}

export const HomeScreen: React.FC<Props> = ({
  userEmail,
  sessions,
  onStartNew,
  onSelectSession,
  onLogout,
}) => {
  const totalShots = sessions.reduce((acc, s) => acc + s.total_shots, 0);
  const madeShots = sessions.reduce((acc, s) => acc + s.made_shots, 0);
  const careerFg = totalShots > 0 ? ((madeShots / totalShots) * 100).toFixed(1) : '0.0';
  const avgConsistency =
    sessions.length > 0
      ? (sessions.reduce((acc, s) => acc + s.form_consistency_score, 0) / sessions.length).toFixed(0)
      : '--';

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.brand}>SHOTVISION AI</Text>
          <Text style={styles.userText}>{userEmail}</Text>
        </View>
        <TouchableOpacity onPress={onLogout} style={styles.logoutBtn}>
          <Text style={styles.logoutText}>登出</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.kpiRow}>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>生涯總命中率</Text>
          <Text style={styles.kpiValue}>{careerFg}%</Text>
          <Text style={styles.kpiSub}>
            {madeShots}/{totalShots} 球
          </Text>
        </View>
        <View style={styles.kpiCard}>
          <Text style={styles.kpiLabel}>平均姿勢穩定度</Text>
          <Text style={[styles.kpiValue, { color: '#38BDF8' }]}>{avgConsistency}</Text>
          <Text style={styles.kpiSub}>滿分 100</Text>
        </View>
      </View>

      <TouchableOpacity style={styles.ctaBtn} onPress={onStartNew}>
        <Text style={styles.ctaText}>+ 拍攝 / 上傳新投籃影片分析</Text>
      </TouchableOpacity>

      <Text style={styles.sectionTitle}>歷史訓練紀錄</Text>
      <FlatList
        data={sessions}
        keyExtractor={(item) => item.session_id}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>尚無訓練紀錄，點擊上方按鈕開始第一次 AI 投籃分析！</Text>
          </View>
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.sessionCard} onPress={() => onSelectSession(item)}>
            <View style={styles.sessionTop}>
              <Text style={styles.sessionTitle}>{item.title}</Text>
              <Text style={styles.sessionFg}>{item.fg_percentage}% FG</Text>
            </View>
            <View style={styles.sessionMeta}>
              <Text style={styles.metaText}>
                進球 {item.made_shots}/{item.total_shots}
              </Text>
              <Text style={styles.metaText}>弧度 {item.avg_release_arc}°</Text>
              <Text style={styles.metaText}>穩定度 {item.form_consistency_score}</Text>
            </View>
          </TouchableOpacity>
        )}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117', padding: 16 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  brand: { color: '#FF6B2C', fontSize: 20, fontWeight: '900', letterSpacing: 1 },
  userText: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  logoutBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: '#21262D' },
  logoutText: { color: '#D1D5DB', fontSize: 12 },
  kpiRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  kpiCard: {
    flex: 1,
    backgroundColor: '#161B22',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  kpiLabel: { color: '#9CA3AF', fontSize: 12 },
  kpiValue: { color: '#22C55E', fontSize: 28, fontWeight: '800', marginVertical: 4 },
  kpiSub: { color: '#6B7280', fontSize: 12 },
  ctaBtn: {
    backgroundColor: '#FF6B2C',
    borderRadius: 14,
    padding: 16,
    alignItems: 'center',
    marginBottom: 20,
  },
  ctaText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  sectionTitle: { color: '#F9FAFB', fontSize: 16, fontWeight: '700', marginBottom: 10 },
  emptyBox: {
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  emptyText: { color: '#9CA3AF', fontSize: 14, textAlign: 'center' },
  sessionCard: {
    backgroundColor: '#161B22',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  sessionTop: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  sessionTitle: { color: '#F9FAFB', fontSize: 15, fontWeight: '700' },
  sessionFg: { color: '#22C55E', fontSize: 15, fontWeight: '800' },
  sessionMeta: { flexDirection: 'row', justifyContent: 'space-between' },
  metaText: { color: '#9CA3AF', fontSize: 12 },
});
