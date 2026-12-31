import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Circle, Line, Path, G, Text as SvgText } from 'react-native-svg';
import type { ShotMetrics } from '../../types/analysis';

interface Props {
  shots: ShotMetrics[];
  selectedShotIndex?: number | null;
  onSelectShot?: (shot: ShotMetrics) => void;
}

const OUTCOME_COLORS: Record<string, string> = {
  swish: '#22C55E',
  bank: '#38BDF8',
  rim_miss: '#F59E0B',
  airball: '#EF4444',
};

export const CourtShotChart: React.FC<Props> = ({ shots, selectedShotIndex, onSelectShot }) => {
  // SVG viewport maps 15m x 14m half-court into 330 x 308
  const W = 330;
  const H = 308;
  const scaleX = (xMeters: number) => (xMeters / 15.0) * W;
  const scaleY = (yMeters: number) => (yMeters / 14.0) * H;

  const hoopX = scaleX(7.5);
  const hoopY = scaleY(1.575);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>2D 半場投籃點位圖 (Shot Chart)</Text>
      <Text style={styles.subtitle}>點擊任一投籃標記查看該球詳細數據</Text>
      <View style={styles.svgWrap}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
          {/* Court floor */}
          <Rect x={0} y={0} width={W} height={H} rx={10} fill="#161B22" stroke="#30363D" strokeWidth={2} />

          {/* Paint / Key (4.9m wide centered at 7.5m, 5.8m deep) */}
          <Rect
            x={scaleX(5.05)}
            y={0}
            width={scaleX(9.95) - scaleX(5.05)}
            height={scaleY(5.8)}
            fill="#1F2937"
            stroke="#4B5563"
            strokeWidth={1.5}
          />

          {/* Free throw circle */}
          <Circle
            cx={scaleX(7.5)}
            cy={scaleY(5.8)}
            r={scaleX(1.8)}
            fill="none"
            stroke="#4B5563"
            strokeWidth={1.5}
          />

          {/* Three-point arc (radius 6.75m centered at hoop) */}
          <Path
            d={`M ${scaleX(0.9)} 0 L ${scaleX(0.9)} ${scaleY(2.99)} A ${scaleX(6.75)} ${scaleY(6.75)} 0 0 0 ${scaleX(14.1)} ${scaleY(2.99)} L ${scaleX(14.1)} 0`}
            fill="none"
            stroke="#6B7280"
            strokeWidth={1.5}
          />

          {/* Backboard & Hoop */}
          <Line x1={scaleX(6.6)} y1={scaleY(1.2)} x2={scaleX(8.4)} y2={scaleY(1.2)} stroke="#E5E7EB" strokeWidth={3} />
          <Circle cx={hoopX} cy={hoopY} r={6} fill="none" stroke="#FF6B2C" strokeWidth={2.5} />

          {/* Shot markers */}
          {shots.map((shot) => {
            const cx = Math.max(12, Math.min(W - 12, scaleX(shot.court_x)));
            const cy = Math.max(12, Math.min(H - 12, scaleY(shot.court_y)));
            const color = OUTCOME_COLORS[shot.outcome_type] || '#9CA3AF';
            const isSelected = selectedShotIndex === shot.shot_index;

            return (
              <G key={shot.shot_index} onPress={() => onSelectShot?.(shot)}>
                {isSelected && <Circle cx={cx} cy={cy} r={12} fill="none" stroke="#FFFFFF" strokeWidth={2} />}
                {shot.made ? (
                  <Circle cx={cx} cy={cy} r={7} fill={color} stroke="#0D1117" strokeWidth={1.5} />
                ) : (
                  <G>
                    <Line x1={cx - 5} y1={cy - 5} x2={cx + 5} y2={cy + 5} stroke={color} strokeWidth={2.5} />
                    <Line x1={cx + 5} y1={cy - 5} x2={cx - 5} y2={cy + 5} stroke={color} strokeWidth={2.5} />
                  </G>
                )}
                <SvgText x={cx} y={cy - 10} fill="#9CA3AF" fontSize="9" textAnchor="middle">
                  #{shot.shot_index}
                </SvgText>
              </G>
            );
          })}
        </Svg>
      </View>

      <View style={styles.legend}>
        <LegendItem color="#22C55E" label="空心 (Swish)" />
        <LegendItem color="#38BDF8" label="打板 (Bank)" />
        <LegendItem color="#F59E0B" label="彈框 (Rim)" />
        <LegendItem color="#EF4444" label="麵包 (Airball)" />
      </View>
    </View>
  );
};

const LegendItem: React.FC<{ color: string; label: string }> = ({ color, label }) => (
  <View style={styles.legendItem}>
    <View style={[styles.dot, { backgroundColor: color }]} />
    <Text style={styles.legendText}>{label}</Text>
  </View>
);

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
  svgWrap: { alignItems: 'center' },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-around', marginTop: 12, gap: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { color: '#D1D5DB', fontSize: 11 },
});
