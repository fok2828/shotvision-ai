import React, { useEffect, useState } from 'react';
import { SafeAreaView, View, Text, ActivityIndicator, StyleSheet, Alert } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import type { User } from 'firebase/auth';

import { AuthScreen } from './src/screens/AuthScreen';
import { HomeScreen } from './src/screens/HomeScreen';
import { CaptureScreen } from './src/screens/CaptureScreen';
import { CalibrationScreen } from './src/screens/CalibrationScreen';
import { DashboardScreen } from './src/screens/DashboardScreen';
import {
  subscribeToAuth,
  subscribeToSessions,
  fetchSessionShots,
  logoutUser,
} from './src/services/firebase';
import { submitVideoForAnalysis, pollAnalysisJob } from './src/services/api';
import type { CalibrationConfig, SessionSummary, ShotMetrics } from './src/types/analysis';

type Screen = 'home' | 'capture' | 'calibration' | 'analyzing' | 'dashboard';

const DEMO_SHOTS: ShotMetrics[] = [
  {
    shot_index: 1,
    made: true,
    outcome_type: 'swish',
    release_speed_ms: 7.2,
    arm_angle_deg: 158.0,
    release_arc_deg: 48.5,
    knee_bend_deg: 118.0,
    kinetic_sync_score: 91.0,
    release_height_cm: 234.0,
    jump_height_cm: 36.0,
    lateral_deviation_deg: -0.6,
    lateral_deviation_direction: 'center',
    court_x: 7.45,
    court_y: 5.85,
    timestamp_sec: 2.4,
    trajectory_points: [],
  },
  {
    shot_index: 2,
    made: false,
    outcome_type: 'rim_miss',
    release_speed_ms: 7.9,
    arm_angle_deg: 149.0,
    release_arc_deg: 42.1,
    knee_bend_deg: 126.0,
    kinetic_sync_score: 76.5,
    release_height_cm: 228.0,
    jump_height_cm: 29.0,
    lateral_deviation_deg: 3.8,
    lateral_deviation_direction: 'right',
    court_x: 11.2,
    court_y: 6.4,
    timestamp_sec: 8.1,
    trajectory_points: [],
  },
  {
    shot_index: 3,
    made: true,
    outcome_type: 'bank',
    release_speed_ms: 6.9,
    arm_angle_deg: 156.5,
    release_arc_deg: 50.2,
    knee_bend_deg: 116.0,
    kinetic_sync_score: 89.0,
    release_height_cm: 236.0,
    jump_height_cm: 38.0,
    lateral_deviation_deg: -1.1,
    lateral_deviation_direction: 'center',
    court_x: 4.1,
    court_y: 4.3,
    timestamp_sec: 14.5,
    trajectory_points: [],
  },
];

const DEMO_SUMMARY: SessionSummary = {
  session_id: 'demo-session',
  title: '範例：45° 側後方投籃分析',
  status: 'completed',
  total_shots: 3,
  made_shots: 2,
  fg_percentage: 66.7,
  avg_release_speed: 7.33,
  avg_release_arc: 46.9,
  avg_arm_angle: 154.5,
  avg_knee_angle: 120.0,
  avg_release_height_cm: 232.7,
  avg_jump_height_cm: 34.3,
  form_consistency_score: 86.4,
  outcome_counts: { swish: 1, bank: 1, rim_miss: 1, airball: 0 },
};

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [devMode, setDevMode] = useState(false);
  const [screen, setScreen] = useState<Screen>('home');
  const [sessions, setSessions] = useState<SessionSummary[]>([DEMO_SUMMARY]);
  const [videoUri, setVideoUri] = useState<string>('');
  const [progress, setProgress] = useState<number>(0);
  const [activeSummary, setActiveSummary] = useState<SessionSummary>(DEMO_SUMMARY);
  const [activeShots, setActiveShots] = useState<ShotMetrics[]>(DEMO_SHOTS);

  useEffect(() => {
    const unsub = subscribeToAuth((u) => setUser(u));
    return unsub;
  }, []);

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeToSessions(user.uid, (list) => {
      if (list.length > 0) setSessions(list);
    });
    return unsub;
  }, [user]);

  const handleConfirmCalibration = async (title: string, calibration: CalibrationConfig) => {
    setScreen('analyzing');
    setProgress(0.05);
    try {
      const { job_id } = await submitVideoForAnalysis({ videoUri, calibration, title });
      const result = await pollAnalysisJob(job_id, (p) => setProgress(p));
      if (result.summary) {
        setActiveSummary(result.summary);
        setActiveShots(result.shots);
        setSessions((prev) => [result.summary!, ...prev]);
        setScreen('dashboard');
      }
    } catch (e) {
      Alert.alert('分析失敗', e instanceof Error ? e.message : '無法連線至後端 CV 伺服器');
      setScreen('home');
    }
  };

  const handleSelectSession = async (session: SessionSummary) => {
    setActiveSummary(session);
    if (user && session.session_id !== 'demo-session') {
      const shots = await fetchSessionShots(user.uid, session.session_id);
      setActiveShots(shots);
    } else {
      setActiveShots(DEMO_SHOTS);
    }
    setScreen('dashboard');
  };

  if (!user && !devMode) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar style="light" />
        <AuthScreen onDevBypass={() => setDevMode(true)} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      {screen === 'home' && (
        <HomeScreen
          userEmail={user?.email || 'demo@shotvision.ai'}
          sessions={sessions}
          onStartNew={() => setScreen('capture')}
          onSelectSession={handleSelectSession}
          onLogout={() => {
            setDevMode(false);
            logoutUser();
          }}
        />
      )}
      {screen === 'capture' && (
        <CaptureScreen
          onVideoSelected={(uri) => {
            setVideoUri(uri);
            setScreen('calibration');
          }}
          onCancel={() => setScreen('home')}
        />
      )}
      {screen === 'calibration' && (
        <CalibrationScreen
          videoUri={videoUri}
          onConfirmCalibration={handleConfirmCalibration}
          onBack={() => setScreen('capture')}
        />
      )}
      {screen === 'analyzing' && (
        <View style={styles.analyzingBox}>
          <ActivityIndicator size="large" color="#FF6B2C" />
          <Text style={styles.analyzingTitle}>AI 正在分析投籃動作與彈道...</Text>
          <Text style={styles.analyzingPct}>{Math.round(progress * 100)}%</Text>
        </View>
      )}
      {screen === 'dashboard' && (
        <DashboardScreen
          summary={activeSummary}
          shots={activeShots}
          onBack={() => setScreen('home')}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#0D1117' },
  analyzingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  analyzingTitle: { color: '#F9FAFB', fontSize: 16, fontWeight: '700', marginTop: 16 },
  analyzingPct: { color: '#FF6B2C', fontSize: 24, fontWeight: '900', marginTop: 8 },
});
