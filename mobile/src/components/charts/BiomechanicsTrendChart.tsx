import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Polyline, Circle, Line, Text as SvgText } from 'react-native-svg';
import type { ShotMetrics } from '../../types/analysis';

interface Props {
  shots: ShotMetrics[];
}

export const BiomechanicsTrendChart: React.FC<Props> = ({ shots }) => {
  const W = 330;
  const H = 190;
  const pad = { left: 36, right: 16, top: 18, bottom: 26 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  if (shots.length === 0) {
    return null;
  }

  const mapX = (idx: number) =>
    shots.length === 1 ? pad.left + plotW / 2 : pad.left + (idx / (shots.length - 1)) * plotW;

  // Normalize angles (80..180 deg) to plot height
  const mapAngleY = (deg: number) => pad.top + (1 - (Math.max(80, Math.min(180, deg)) - 80) / 100) * plotH;

  const armPoints = shots.map((s, i) => `${mapX(i)},${mapAngleY(s.arm_angle_deg)}`).join(' ');
  const kneePoints = shots.map((s, i) => `${mapX(i)},${mapAngleY(s.knee_bend_deg)}`).join(' ');

  return (
    <View style={styles.card}>
      <Text style={styles.title}>出手姿勢與發力穩定度趨勢</Text>
      <Text style={styles.subtitle}>追蹤每一球的手臂伸展角度與膝蓋下蹲角度</Text>
      <View style={styles.svgWrap}>
        <Svg width={W} height={H}>
          {[90, 130, 170].map((v) => (
            <React.Fragment key={v}>
              <Line x1={pad.left} y1={mapAngleY(v)} x2={W - pad.right} y2={mapAngleY(v)} stroke="#21262D" />
              <SvgText x={pad.left - 6} y={mapAngleY(v) + 3} fill="#9CA3AF" fontSize="10" textAnchor="end">
                {v}°
              </SvgText>
            </React.Fragment>
          ))}

          {shots.length > 1 && (
            <>
              <Polyline fill="none" stroke="#FF6B2C" strokeWidth={2.5} points={armPoints} />
              <Polyline fill="none" stroke="#38BDF8" strokeWidth={2.5} points={kneePoints} />
            </>
          )}

          {shots.map((s, i) => (
            <React.Fragment key={s.shot_index}>
              <Circle cx={mapX(i)} cy={mapAngleY(s.arm_angle_deg)} r={4} fill="#FF6B2C" />
              <Circle cx={mapX(i)} cy={mapAngleY(s.knee_bend_deg)} r={4} fill="#38BDF8" />
              <SvgText x={mapX(i)} y={H - 6} fill="#9CA3AF" fontSize="9" textAnchor="middle">
                #{s.shot_index}
              </SvgText>
            </React.Fragment>
          ))}
        </Svg>
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.line, { backgroundColor: '#FF6B2C' }]} />
          <Text style={styles.legendText}>出手手臂角度</Text>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.line, { backgroundColor: '#38BDF8' }]} />
          <Text style={styles.legendText}>膝蓋彎曲角度</Text>
        </View>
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
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 20, marginTop: 8 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  line: { width: 14, height: 3, borderRadius: 2 },
  legendText: { color: '#D1D5DB', fontSize: 12 },
});
