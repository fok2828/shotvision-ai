import React, { useRef, useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';

interface Props {
  onVideoSelected: (uri: string) => void;
  onCancel: () => void;
}

export const CaptureScreen: React.FC<Props> = ({ onVideoSelected, onCancel }) => {
  const [permission, requestPermission] = useCameraPermissions();
  const [recording, setRecording] = useState(false);
  const cameraRef = useRef<CameraView>(null);

  const handlePickVideo = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      quality: 1,
    });
    if (!res.canceled && res.assets[0]?.uri) {
      onVideoSelected(res.assets[0].uri);
    }
  };

  const handleToggleRecord = async () => {
    if (!cameraRef.current) return;
    if (recording) {
      cameraRef.current.stopRecording();
      setRecording(false);
      return;
    }
    try {
      setRecording(true);
      const video = await cameraRef.current.recordAsync({ maxDuration: 300 });
      setRecording(false);
      if (video?.uri) {
        onVideoSelected(video.uri);
      }
    } catch (e) {
      setRecording(false);
      Alert.alert('錄影錯誤', e instanceof Error ? e.message : '無法啟動錄影');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onCancel}>
          <Text style={styles.backText}>← 返回</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>拍攝或選取訓練影片</Text>
        <View style={{ width: 48 }} />
      </View>

      <View style={styles.guideBanner}>
        <Text style={styles.guideText}>
          拍攝建議：請將手機架於腳架上，置於球場 45° 側後方，確保畫面同時涵蓋「籃框」與「禁區罰球線四角」。
        </Text>
      </View>

      <View style={styles.cameraWrap}>
        {permission?.granted ? (
          <CameraView ref={cameraRef} style={styles.camera} mode="video" facing="back" />
        ) : (
          <View style={styles.permBox}>
            <Text style={styles.permText}>需要相機權限以錄製投籃影片，或直接從相簿選取影片。</Text>
            <TouchableOpacity style={styles.permBtn} onPress={requestPermission}>
              <Text style={styles.permBtnText}>授權相機權限</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      <View style={styles.controls}>
        <TouchableOpacity style={styles.pickBtn} onPress={handlePickVideo}>
          <Text style={styles.pickBtnText}>從相簿選取影片</Text>
        </TouchableOpacity>

        {permission?.granted && (
          <TouchableOpacity
            style={[styles.recordBtn, recording && styles.recordingActive]}
            onPress={handleToggleRecord}
          >
            <Text style={styles.recordBtnText}>{recording ? '停止錄影' : '開始連續錄影'}</Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117', padding: 16 },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  backText: { color: '#38BDF8', fontSize: 15 },
  headerTitle: { color: '#F9FAFB', fontSize: 16, fontWeight: '700' },
  guideBanner: {
    backgroundColor: 'rgba(56, 189, 248, 0.12)',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#38BDF8',
    marginBottom: 12,
  },
  guideText: { color: '#E0F2FE', fontSize: 12, lineHeight: 18 },
  cameraWrap: { flex: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: '#161B22', marginBottom: 16 },
  camera: { flex: 1 },
  permBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  permText: { color: '#9CA3AF', fontSize: 14, textAlign: 'center', marginBottom: 16 },
  permBtn: { backgroundColor: '#38BDF8', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 10 },
  permBtnText: { color: '#0D1117', fontWeight: '700' },
  controls: { flexDirection: 'row', gap: 12 },
  pickBtn: {
    flex: 1,
    backgroundColor: '#21262D',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#30363D',
  },
  pickBtnText: { color: '#F9FAFB', fontWeight: '700' },
  recordBtn: { flex: 1, backgroundColor: '#FF6B2C', padding: 15, borderRadius: 12, alignItems: 'center' },
  recordingActive: { backgroundColor: '#EF4444' },
  recordBtnText: { color: '#FFFFFF', fontWeight: '800' },
});
