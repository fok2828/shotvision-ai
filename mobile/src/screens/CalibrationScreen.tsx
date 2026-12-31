import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, GestureResponderEvent, TextInput } from 'react-native';
import Svg, { Circle, Rect, Text as SvgText } from 'react-native-svg';
import type { CalibrationConfig, Point2D } from '../types/analysis';

interface Props {
  videoUri: string;
  onConfirmCalibration: (title: string, calibration: CalibrationConfig) => void;
  onBack: () => void;
}

const STEP_LABELS = [
  '1. 點選「罰球線左角」',
  '2. 點選「罰球線右角」',
  '3. 點選「底線禁區右角」',
  '4. 點選「底線禁區左角」',
  '5. 點選「籃框中心位置」',
];

export const CalibrationScreen: React.FC<Props> = ({ onConfirmCalibration, onBack }) => {
  const [title, setTitle] = useState('45° 側後方投籃訓練');
  const [shootingHand, setShootingHand] = useState<'right' | 'left'>('right');
  const [points, setPoints] = useState<Point2D[]>([]);
  const [hoopCenter, setHoopCenter] = useState<Point2D | null>(null);

  const CANVAS_W = 330;
  const CANVAS_H = 220;

  const handleCanvasTap = (e: GestureResponderEvent) => {
    const { locationX, locationY } = e.nativeEvent;
    // Scale from preview canvas (330x220) to standard 640x360 backend coordinates
    const scaledPt = {
      x: Math.round((locationX / CANVAS_W) * 640),
      y: Math.round((locationY / CANVAS_H) * 360),
    };

    if (points.length < 4) {
      setPoints([...points, scaledPt]);
    } else if (!hoopCenter) {
      setHoopCenter(scaledPt);
    }
  };

  const handleUsePreset = () => {
    setPoints([
      { x: 120, y: 290 },
      { x: 490, y: 290 },
      { x: 540, y: 340 },
      { x: 90, y: 340 },
    ]);
    setHoopCenter({ x: 480, y: 120 });
  };

  const handleSubmit = () => {
    if (points.length < 4 || !hoopCenter) return;
    onConfirmCalibration(title.trim() || 'Shooting Session', {
      image_points: points,
      hoop_bbox: {
        x: hoopCenter.x - 18,
        y: hoopCenter.y - 6,
        width: 36,
        height: 12,
      },
      shooting_hand: shootingHand,
    });
  };

  const currentStep = points.length < 4 ? STEP_LABELS[points.length] : !hoopCenter ? STEP_LABELS[4] : '校準完成！';

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.backText}>← 重選影片</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>4 點球場透視校準</Text>
        <View style={{ width: 64 }} />
      </View>

      <TextInput
        style={styles.input}
        value={title}
        onChangeText={setTitle}
        placeholder="訓練名稱"
        placeholderTextColor="#6B7280"
      />

      <View style={styles.handRow}>
        <Text style={styles.handLabel}>慣用手：</Text>
        {(['right', 'left'] as const).map((h) => (
          <TouchableOpacity
            key={h}
            style={[styles.handChip, shootingHand === h && styles.handChipActive]}
            onPress={() => setShootingHand(h)}
          >
            <Text style={styles.handChipText}>{h === 'right' ? '右手投籃' : '左手投籃'}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <View style={styles.stepBox}>
        <Text style={styles.stepText}>{currentStep}</Text>
      </View>

      <View style={styles.canvasWrap} onTouchEnd={handleCanvasTap}>
        <Svg width={CANVAS_W} height={CANVAS_H}>
          <Rect x={0} y={0} width={CANVAS_W} height={CANVAS_H} rx={12} fill="#161B22" stroke="#30363D" />
          <SvgText x={CANVAS_W / 2} y={CANVAS_H / 2} fill="#4B5563" fontSize="13" textAnchor="middle">
            點擊畫面標記禁區四角與籃框
          </SvgText>
          {points.map((p, idx) => {
            const px = (p.x / 640) * CANVAS_W;
            const py = (p.y / 360) * CANVAS_H;
            return (
              <React.Fragment key={idx}>
                <Circle cx={px} cy={py} r={7} fill="#38BDF8" />
                <SvgText x={px} y={py - 10} fill="#38BDF8" fontSize="11" textAnchor="middle">
                  P{idx + 1}
                </SvgText>
              </React.Fragment>
            );
          })}
          {hoopCenter && (
            <Rect
              x={(hoopCenter.x / 640) * CANVAS_W - 14}
              y={(hoopCenter.y / 360) * CANVAS_H - 6}
              width={28}
              height={12}
              fill="none"
              stroke="#FF6B2C"
              strokeWidth={2.5}
            />
          )}
        </Svg>
      </View>

      <View style={styles.actions}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setPoints([]); setHoopCenter(null); }}>
          <Text style={styles.secondaryText}>重設點位</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={handleUsePreset}>
          <Text style={styles.secondaryText}>套用預設球場</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity
        style={[styles.submitBtn, (points.length < 4 || !hoopCenter) && styles.submitDisabled]}
        disabled={points.length < 4 || !hoopCenter}
        onPress={handleSubmit}
      >
        <Text style={styles.submitText}>開始 AI 分析影片</Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117', padding: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  backText: { color: '#38BDF8', fontSize: 14 },
  headerTitle: { color: '#F9FAFB', fontSize: 16, fontWeight: '700' },
  input: {
    backgroundColor: '#161B22',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 10,
    padding: 12,
    color: '#F9FAFB',
    marginBottom: 10,
  },
  handRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  handLabel: { color: '#9CA3AF', fontSize: 13 },
  handChip: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#161B22',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  handChipActive: { backgroundColor: '#FF6B2C', borderColor: '#FF6B2C' },
  handChipText: { color: '#F9FAFB', fontSize: 13, fontWeight: '600' },
  stepBox: { backgroundColor: '#1F2937', padding: 10, borderRadius: 10, marginBottom: 12 },
  stepText: { color: '#38BDF8', fontSize: 14, fontWeight: '700', textAlign: 'center' },
  canvasWrap: { alignItems: 'center', marginBottom: 14 },
  actions: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  secondaryBtn: {
    flex: 1,
    backgroundColor: '#21262D',
    padding: 12,
    borderRadius: 10,
    alignItems: 'center',
  },
  secondaryText: { color: '#D1D5DB', fontSize: 13, fontWeight: '600' },
  submitBtn: { backgroundColor: '#22C55E', padding: 16, borderRadius: 12, alignItems: 'center' },
  submitDisabled: { opacity: 0.4 },
  submitText: { color: '#0D1117', fontSize: 16, fontWeight: '800' },
});
