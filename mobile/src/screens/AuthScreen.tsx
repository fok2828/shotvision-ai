import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { signInUser, registerUser } from '../services/firebase';

interface Props {
  onDevBypass?: () => void;
}

export const AuthScreen: React.FC<Props> = ({ onDevBypass }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim() || !password.trim()) {
      setError('請輸入 Email 與密碼');
      return;
    }
    setLoading(true);
    try {
      if (isRegister) {
        await registerUser(email.trim(), password, displayName.trim() || 'Shooter');
      } else {
        await signInUser(email.trim(), password);
      }
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : '登入失敗，請檢查 Firebase 設定');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.brand}>SHOTVISION AI</Text>
        <Text style={styles.tagline}>籃球投籃 AI 動作與彈道分析系統</Text>

        {isRegister && (
          <TextInput
            style={styles.input}
            placeholder="球員暱稱"
            placeholderTextColor="#6B7280"
            value={displayName}
            onChangeText={setDisplayName}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor="#6B7280"
          autoCapitalize="none"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
        />

        <TextInput
          style={styles.input}
          placeholder="密碼 (至少 6 碼)"
          placeholderTextColor="#6B7280"
          secureTextEntry
          value={password}
          onChangeText={setPassword}
        />

        {error && <Text style={styles.error}>{error}</Text>}

        <TouchableOpacity style={styles.primaryBtn} onPress={handleSubmit} disabled={loading}>
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>{isRegister ? '建立帳號' : '登入訓練系統'}</Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={styles.linkBtn} onPress={() => setIsRegister((v) => !v)}>
          <Text style={styles.linkText}>
            {isRegister ? '已有帳號？返回登入' : '還沒有帳號？立即註冊'}
          </Text>
        </TouchableOpacity>

        {onDevBypass && (
          <TouchableOpacity style={styles.demoBtn} onPress={onDevBypass}>
            <Text style={styles.demoBtnText}>離線 / 模擬數據預覽模式</Text>
          </TouchableOpacity>
        )}
      </View>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0D1117', justifyContent: 'center', padding: 20 },
  card: {
    backgroundColor: '#161B22',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  brand: { color: '#FF6B2C', fontSize: 28, fontWeight: '900', letterSpacing: 1.5, textAlign: 'center' },
  tagline: { color: '#9CA3AF', fontSize: 13, textAlign: 'center', marginTop: 4, marginBottom: 24 },
  input: {
    backgroundColor: '#0D1117',
    borderWidth: 1,
    borderColor: '#30363D',
    borderRadius: 12,
    padding: 14,
    color: '#F9FAFB',
    fontSize: 15,
    marginBottom: 12,
  },
  error: { color: '#EF4444', fontSize: 13, marginBottom: 12, textAlign: 'center' },
  primaryBtn: {
    backgroundColor: '#FF6B2C',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  linkBtn: { marginTop: 16, alignItems: 'center' },
  linkText: { color: '#38BDF8', fontSize: 14 },
  demoBtn: {
    marginTop: 16,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#30363D',
    alignItems: 'center',
  },
  demoBtnText: { color: '#9CA3AF', fontSize: 13 },
});
