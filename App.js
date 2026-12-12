import React, { useEffect, useState } from 'react';
import {
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ActivityIndicator,
  Alert
} from 'react-native';
import auth from '@react-native-firebase/auth';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import * as DocumentPicker from 'expo-document-picker';
import {
  signInWithRealDeviceGoogle,
  signInWithEmailPassword,
  sendPhoneOtp,
  signOutApp
} from './src/services/firebase';
import {
  syncSession,
  fetchConnectedAccounts,
  getOAuthConnectUrl,
  removeConnectedAccount,
  publishToSocialAccounts
} from './src/services/api';

const PLATFORMS = [
  { id: 'facebook', name: 'فیس بک (Facebook)', color: '#1877F2' },
  { id: 'youtube', name: 'یوٹیوب (YouTube)', color: '#FF0000' },
  { id: 'tiktok', name: 'ٹک ٹاک (TikTok)', color: '#111827' },
  { id: 'instagram', name: 'انسٹاگرام (Instagram)', color: '#E1306C' }
];

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loginTab, setLoginTab] = useState('google'); // google | email | phone
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [confirmObj, setConfirmObj] = useState(null);

  const [accounts, setAccounts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedFile, setSelectedFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const unsub = auth().onAuthStateChanged(async (fbUser) => {
      setUser(fbUser);
      if (fbUser) {
        try {
          const data = await syncSession();
          setAccounts(data.accounts || []);
          setSelectedIds((data.accounts || []).map((a) => a.id));
        } catch (err) {
          console.warn('Backend sync error:', err.message);
        }
      } else {
        setAccounts([]);
        setSelectedIds([]);
      }
      setLoading(false);
    });
    return unsub;
  }, []);

  useEffect(() => {
    const sub = Linking.addEventListener('url', async ({ url }) => {
      if (url.includes('oauth-callback')) {
        try {
          const accs = await fetchConnectedAccounts();
          setAccounts(accs);
          setSelectedIds(accs.map((a) => a.id));
        } catch (_) {}
      }
    });
    return () => sub.remove();
  }, []);

  async function handleGoogleLogin() {
    try {
      await signInWithRealDeviceGoogle();
    } catch (err) {
      Alert.alert('گوگل لاگ ان ایرر', err.message);
    }
  }

  async function handleEmailLogin() {
    try {
      await signInWithEmailPassword(email.trim(), password);
    } catch (err) {
      Alert.alert('ای میل لاگ ان ایرر', err.message);
    }
  }

  async function handleSendOtp() {
    try {
      const confirmation = await sendPhoneOtp(phone.trim());
      setConfirmObj(confirmation);
      Alert.alert('او ٹی پی بھیج دیا گیا', 'اپنا SMS کوڈ درج کریں۔');
    } catch (err) {
      Alert.alert('فون او ٹی پی ایرر', err.message);
    }
  }

  async function handleVerifyOtp() {
    try {
      await confirmObj.confirm(otpCode.trim());
      setConfirmObj(null);
      setOtpCode('');
    } catch (err) {
      Alert.alert('غلط کوڈ', err.message);
    }
  }

  async function handleConnectPlatform(platformId) {
    try {
      const authUrl = await getOAuthConnectUrl(platformId);
      await WebBrowser.openAuthSessionAsync(authUrl, 'socialhub://oauth-callback');
      const accs = await fetchConnectedAccounts();
      setAccounts(accs);
      setSelectedIds(accs.map((a) => a.id));
    } catch (err) {
      Alert.alert('اکاؤنٹ جوڑنے میں مسئلہ', err.message);
    }
  }

  async function handleRemoveAccount(accountId) {
    try {
      await removeConnectedAccount(accountId);
      const next = accounts.filter((a) => a.id !== accountId);
      setAccounts(next);
      setSelectedIds(selectedIds.filter((id) => id !== accountId));
    } catch (err) {
      Alert.alert('ایرر', err.message);
    }
  }

  async function handlePickFile() {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['video/*', 'image/*'],
      copyToCacheDirectory: true
    });
    if (!res.canceled && res.assets?.[0]) {
      setSelectedFile(res.assets[0]);
    }
  }

  async function handlePublish() {
    if (selectedIds.length === 0) {
      Alert.alert('اکاؤنٹ منتخب کریں', 'کم از کم ایک سوشل میڈیا اکاؤنٹ منتخب کریں۔');
      return;
    }
    if (!selectedFile && !caption.trim()) {
      Alert.alert('مواد شامل کریں', 'ویڈیو، تصویر یا ٹیکسٹ لکھیں۔');
      return;
    }
    setIsUploading(true);
    setUploadProgress(0);
    try {
      const res = await publishToSocialAccounts({
        file: selectedFile,
        caption,
        accountIds: selectedIds,
        onProgress: setUploadProgress
      });
      const failed = res.results.filter((r) => !r.ok);
      if (failed.length === 0) {
        Alert.alert('کامیابی', 'تمام منتخب اکاؤنٹس پر پوسٹ اپلوڈ ہو گئی!');
        setSelectedFile(null);
        setCaption('');
      } else {
        Alert.alert(
          'جزوی کامیابی',
          failed.map((f) => `${f.platform}: ${f.error}`).join('\n')
        );
      }
    } catch (err) {
      Alert.alert('اپلوڈ ایرر', err.message);
    } finally {
      setIsUploading(false);
    }
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#4F46E5" />
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.container}>
        <ScrollView contentContainerStyle={styles.authBox}>
          <Text style={styles.title}>سوشل ہب پرو (SocialHub Pro)</Text>
          <Text style={styles.subtitle}>اپنے اصل اکاؤنٹ سے لاگ ان کریں</Text>

          <View style={styles.tabsRow}>
            {[
              { id: 'google', label: 'گوگل' },
              { id: 'email', label: 'ای میل' },
              { id: 'phone', label: 'فون نمبر' }
            ].map((t) => (
              <TouchableOpacity
                key={t.id}
                onPress={() => setLoginTab(t.id)}
                style={[styles.tabBtn, loginTab === t.id && styles.tabBtnActive]}
              >
                <Text style={[styles.tabText, loginTab === t.id && styles.tabTextActive]}>{t.label}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {loginTab === 'google' && (
            <TouchableOpacity style={styles.primaryBtn} onPress={handleGoogleLogin}>
              <Text style={styles.primaryBtnText}>موبائل کے گوگل اکاؤنٹس سے لاگ ان کریں</Text>
            </TouchableOpacity>
          )}

          {loginTab === 'email' && (
            <View style={styles.formGap}>
              <TextInput
                style={styles.input}
                placeholder="ای میل ایڈریس"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <TextInput
                style={styles.input}
                placeholder="پاسورڈ"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
              />
              <TouchableOpacity style={styles.primaryBtn} onPress={handleEmailLogin}>
                <Text style={styles.primaryBtnText}>ای میل سے لاگ ان کریں</Text>
              </TouchableOpacity>
            </View>
          )}

          {loginTab === 'phone' && (
            <View style={styles.formGap}>
              <TextInput
                style={styles.input}
                placeholder="+923001234567"
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
              {!confirmObj ? (
                <TouchableOpacity style={styles.primaryBtn} onPress={handleSendOtp}>
                  <Text style={styles.primaryBtnText}>او ٹی پی بھیجیں</Text>
                </TouchableOpacity>
              ) : (
                <>
                  <TextInput
                    style={styles.input}
                    placeholder="SMS او ٹی پی کوڈ"
                    value={otpCode}
                    onChangeText={setOtpCode}
                    keyboardType="number-pad"
                  />
                  <TouchableOpacity style={styles.primaryBtn} onPress={handleVerifyOtp}>
                    <Text style={styles.primaryBtnText}>تصدیق کریں اور لاگ ان ہوں</Text>
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.dashContent}>
        <View style={styles.headerRow}>
          <Text style={styles.headerTitle}>سوشل ہب ڈیش بورڈ</Text>
          <TouchableOpacity onPress={signOutApp} style={styles.logoutBtn}>
            <Text style={styles.logoutText}>لاگ آؤٹ</Text>
          </TouchableOpacity>
        </View>

        {PLATFORMS.map((p) => {
          const list = accounts.filter((a) => a.platform === p.id);
          return (
            <View key={p.id} style={styles.card}>
              <View style={styles.cardHeader}>
                <Text style={[styles.cardTitle, { color: p.color }]}>{p.name}</Text>
                <TouchableOpacity
                  style={styles.addBtn}
                  onPress={() => handleConnectPlatform(p.id)}
                >
                  <Text style={styles.addBtnText}>+ اکاؤنٹ شامل کریں</Text>
                </TouchableOpacity>
              </View>

              {list.length === 0 ? (
                <Text style={styles.emptyText}>ابھی کوئی اکاؤنٹ منسلک نہیں</Text>
              ) : (
                list.map((acc) => {
                  const isSel = selectedIds.includes(acc.id);
                  return (
                    <View key={acc.id} style={styles.accRow}>
                      <TouchableOpacity
                        style={styles.accInfo}
                        onPress={() =>
                          setSelectedIds(
                            isSel
                              ? selectedIds.filter((x) => x !== acc.id)
                              : [...selectedIds, acc.id]
                          )
                        }
                      >
                        <Text style={styles.accHandle}>
                          {isSel ? '☑ ' : '☐ '} {acc.handle}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleRemoveAccount(acc.id)}>
                        <Text style={styles.removeText}>ہٹائیں</Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )}
            </View>
          );
        })}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>تمام منتخب اکاؤنٹس پر اپلوڈ کریں</Text>
          <TouchableOpacity style={styles.fileBtn} onPress={handlePickFile}>
            <Text style={styles.fileBtnText}>
              {selectedFile ? `منتخب فائل: ${selectedFile.name}` : 'ویڈیو یا تصویر منتخب کریں'}
            </Text>
          </TouchableOpacity>
          <TextInput
            style={[styles.input, { height: 90, textAlignVertical: 'top' }]}
            placeholder="ٹیکسٹ / کیپشن لکھیں..."
            value={caption}
            onChangeText={setCaption}
            multiline
          />
          {isUploading && (
            <Text style={styles.progressText}>اپلوڈ جاری ہے: {uploadProgress}%</Text>
          )}
          <TouchableOpacity
            style={[styles.primaryBtn, isUploading && { opacity: 0.6 }]}
            onPress={handlePublish}
            disabled={isUploading}
          >
            <Text style={styles.primaryBtnText}>
              {isUploading ? 'اپلوڈ ہو رہا ہے...' : 'سب پر اپلوڈ کریں'}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  authBox: { padding: 24, justifyContent: 'center', flexGrow: 1 },
  title: { fontSize: 24, fontWeight: 'bold', color: '#0F172A', textAlign: 'center', marginBottom: 6 },
  subtitle: { fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24 },
  tabsRow: { flexDirection: 'row', backgroundColor: '#E2E8F0', borderRadius: 12, padding: 4, marginBottom: 20 },
  tabBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, alignItems: 'center' },
  tabBtnActive: { backgroundColor: '#FFFFFF' },
  tabText: { fontSize: 13, fontWeight: '600', color: '#475569' },
  tabTextActive: { color: '#4F46E5' },
  formGap: { gap: 12 },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14
  },
  primaryBtn: {
    backgroundColor: '#4F46E5',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6
  },
  primaryBtnText: { color: '#FFFFFF', fontWeight: 'bold', fontSize: 15 },
  dashContent: { padding: 16, gap: 14 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: '#0F172A' },
  logoutBtn: { backgroundColor: '#E2E8F0', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10 },
  logoutText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, borderWidth: 1, borderColor: '#E2E8F0', gap: 10 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: 16, fontWeight: 'bold', color: '#0F172A' },
  addBtn: { backgroundColor: '#EEF2FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
  addBtnText: { color: '#4F46E5', fontSize: 12, fontWeight: 'bold' },
  emptyText: { fontSize: 12, color: '#94A3B8' },
  accRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  accInfo: { flex: 1 },
  accHandle: { fontSize: 14, fontWeight: '600', color: '#1E293B' },
  removeText: { fontSize: 12, color: '#E11D48', fontWeight: '600' },
  fileBtn: { borderWidth: 1, borderStyle: 'dashed', borderColor: '#94A3B8', borderRadius: 12, padding: 14, alignItems: 'center', backgroundColor: '#F8FAFC' },
  fileBtnText: { fontSize: 13, fontWeight: '600', color: '#4F46E5' },
  progressText: { fontSize: 13, fontWeight: 'bold', color: '#059669', textAlign: 'center' }
});
