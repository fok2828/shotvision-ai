import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Rect, Line, Circle, Text as SvgText } from 'react-native-svg';
import type { ShotMetrics } from '../../types/analysis';

interface Props {
  shots: ShotMetrics[];
}

export const ArcDeviationScatter: React.FC<Props> = ({ shots }) => {
  const W = 330;
  const H = 220;
  const pad = { left: 36, right: 16, top: 16, bottom: 30 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  // X: lateral_deviation_deg in [-12, +12], Y: release_arc_deg in [25, 70]
  const mapX = (deg: number) => pad.left + ((Math.max(-12, Math.min(12, deg)) + 12) / 24) * plotW;
  const mapY = (arc: number) => pad.top + (1 - (Math.max(25, Math.min(70, arc)) - 25) / 45) * plotH;

  // Ideal sweet spot: arc 45..52, deviation -2..+2
  const sweetX1 = mapX(-2);
  const sweetX2 = mapX(2);
  const sweetY1 = mapY(52);
  const sweetY2 = mapY(45);

  return (
    <View style={styles.card}>
      <Text style={styles.title}>投籃弧度 vs. 左右偏移散點圖</Text>
      <Text style={styles.subtitle}>綠色框為黃金甜蜜區（弧度 45°–52°、左右偏移 ±2° 內）</Text>
      <View style={styles.svgWrap}>
        <Svg width={W} height={H}>
          <Rect x={pad.left} y={pad.top} width={plotW} height={plotH} fill="#0D1117" stroke="#30363D" />

          {/* Sweet spot box */}
          <Rect
            x={sweetX1}
            y={sweetY1}
            width={sweetX2 - sweetX1}
            height={sweetY2 - sweetY1}
            fill="rgba(34, 197, 94, 0.16)"
            stroke="#22C55E"
            strokeDasharray="4,3"
          />

          {/* Center vertical axis (0 deg) */}
          <Line x1={mapX(0)} y1={pad.top} x2={mapX(0)} y2={pad.top + plotH} stroke="#4B5563" strokeWidth={1} />

          {/* Y axis labels */}
          {[30, 45, 60].map((arc) => (
            <SvgText key={arc} x={pad.left - 6} y={mapY(arc) + 3} fill="#9CA3AF" fontSize="10" textAnchor="end">
              {arc}°
            </SvgText>
          ))}

          {/* X axis labels */}
          <SvgText x={mapX(-10)} y={H - 8} fill="#9CA3AF" fontSize="10" textAnchor="middle">
            偏左 10°
          </SvgText>
          <SvgText x={mapX(0)} y={H - 8} fill="#D1D5DB" fontSize="10" textAnchor="middle">
            正中 0°
          </SvgText>
          <SvgText x={mapX(10)} y={H - 8} fill="#9CA3AF" fontSize="10" textAnchor="middle">
            偏右 10°
          </SvgText>

          {shots.map((s) => (
            <Circle
              key={s.shot_index}
              cx={mapX(s.lateral_deviation_deg)}
              cy={mapY(s.release_arc_deg)}
              r={5.5}
              fill={s.made ? '#22C55E' : '#EF4444'}
              opacity={0.9}
              stroke="#0D1117"
              strokeWidth={1.2}
            />
          ))}
        </Svg>
      </View>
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
  svgWrap: { alignItems: 'center' },
});
