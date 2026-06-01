import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Image,
  Alert,
  Animated,
  Dimensions,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { getItem, setItem, KEYS } from '@/hooks/useStorage';
import { compareCheckin } from '@/utils/anthropic';
import { BodyAnalysis, CheckInRecord, UserProfile } from '@/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_HEIGHT = 180;

const LOADING_MESSAGES = [
  'Comparing to your original analysis...',
  'Measuring your progress...',
  'Identifying improvements...',
  'Updating your timeline...',
  'Writing your coach feedback...',
];

type PhotoKey = 'front' | 'back' | 'side';

interface PhotoData {
  uri: string;
  base64: string;
}

type Step = 'upload' | 'loading' | 'results';

export default function CheckInScreen() {
  const router = useRouter();
  const [step, setStep] = useState<Step>('upload');
  const [photos, setPhotos] = useState<Partial<Record<PhotoKey, PhotoData>>>({});
  const [msgIndex, setMsgIndex] = useState(0);
  const [result, setResult] = useState<Omit<CheckInRecord, 'id' | 'date'> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const scanAnim = useRef(new Animated.Value(0)).current;

  const allUploaded = photos.front && photos.back && photos.side;

  useEffect(() => {
    if (step !== 'loading') return;
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, { toValue: 1, duration: 2200, useNativeDriver: true }),
        Animated.timing(scanAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
      ])
    );
    scanLoop.start();
    return () => scanLoop.stop();
  }, [step]);

  useEffect(() => {
    if (step !== 'loading') return;
    const interval = setInterval(() => {
      setMsgIndex((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 2800);
    return () => clearInterval(interval);
  }, [step]);

  async function pickPhoto(key: PhotoKey) {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission required', 'Please allow photo library access.');
      return;
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: 'images',
      allowsEditing: true,
      aspect: [2, 3],
      quality: 0.5,
      base64: true,
    });

    if (!res.canceled && res.assets[0]) {
      const asset = res.assets[0];
      if (!asset.base64) {
        Alert.alert('Error', 'Could not read image data.');
        return;
      }
      setPhotos((prev) => ({
        ...prev,
        [key]: { uri: asset.uri, base64: asset.base64! },
      }));
    }
  }

  async function startAnalysis() {
    if (!allUploaded) return;
    setStep('loading');
    setError(null);
    try {
      const [analysis, profile] = await Promise.all([
        getItem<BodyAnalysis>(KEYS.BODY_ANALYSIS),
        getItem<UserProfile>(KEYS.USER_PROFILE),
      ]);

      if (!analysis || !profile) {
        throw new Error('No original analysis found. Please complete the body analysis first.');
      }

      const checkInResult = await compareCheckin(
        {
          front: (photos.front as PhotoData).base64,
          back: (photos.back as PhotoData).base64,
          side: (photos.side as PhotoData).base64,
        },
        analysis,
        { goalText: profile.goalText, name: profile.name }
      );

      setResult(checkInResult);
      setStep('results');
    } catch (err: any) {
      setError(err.message || 'Check-in failed. Please try again.');
      setStep('upload');
    }
  }

  async function saveAndFinish() {
    if (!result) return;
    setSaving(true);
    try {
      const existing = (await getItem<CheckInRecord[]>(KEYS.CHECK_IN_HISTORY)) ?? [];
      const record: CheckInRecord = {
        ...result,
        id: Date.now().toString(),
        date: new Date().toISOString().split('T')[0],
      };
      await setItem(KEYS.CHECK_IN_HISTORY, [record, ...existing]);
      router.back();
    } finally {
      setSaving(false);
    }
  }

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, PHOTO_HEIGHT - 3],
  });

  if (step === 'loading') {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.logo}>FitAI</Text>
        <Text style={styles.loadingTitle}>Analyzing your progress</Text>
        <Text style={styles.loadingSubtitle}>Comparing to your original analysis</Text>

        <View style={styles.photosRow}>
          {(['front', 'back', 'side'] as const).map((key) => (
            <View key={key} style={styles.photoBox}>
              <Image source={{ uri: (photos[key] as PhotoData).uri }} style={styles.photoImg} />
              <Animated.View style={[styles.scanLine, { transform: [{ translateY }] }]} />
            </View>
          ))}
        </View>

        <Text style={styles.loadingMsg}>{LOADING_MESSAGES[msgIndex]}</Text>
        <Text style={styles.loadingNote}>This may take 20–40 seconds</Text>
      </View>
    );
  }

  if (step === 'results' && result) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.resultsHeader}>
            <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={20} color={Colors.textSecondary} />
            </TouchableOpacity>
            <Text style={styles.resultsTitle}>Progress Check-In</Text>
            <Text style={styles.resultsDate}>{new Date().toLocaleDateString()}</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>What's Improved</Text>
            <View style={styles.listCard}>
              {result.improved.length > 0 ? (
                result.improved.map((item, i) => (
                  <View key={i} style={styles.listRow}>
                    <View style={styles.greenDot}>
                      <Ionicons name="arrow-up" size={10} color={Colors.white} />
                    </View>
                    <Text style={styles.listText}>{item}</Text>
                  </View>
                ))
              ) : (
                <Text style={styles.emptyText}>Keep pushing — visible changes take time!</Text>
              )}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Still Needs Work</Text>
            <View style={styles.listCard}>
              {result.stillNeedsWork.map((item, i) => (
                <View key={i} style={styles.listRow}>
                  <View style={styles.orangeDot}>
                    <Ionicons name="warning" size={10} color={Colors.white} />
                  </View>
                  <Text style={styles.listText}>{item}</Text>
                </View>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Updated Timeline</Text>
            <View style={styles.timelineCard}>
              <Text style={styles.timelineText}>{result.updatedTimeline}</Text>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Coach Notes</Text>
            <View style={styles.coachCard}>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI Coach</Text>
              </View>
              <Text style={styles.coachText}>{result.coachNotes}</Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={saveAndFinish}
            disabled={saving}
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
          >
            {saving ? (
              <ActivityIndicator color={Colors.white} size="small" />
            ) : (
              <Text style={styles.saveBtnLabel}>Save Check-In</Text>
            )}
          </TouchableOpacity>

          <View style={styles.bottomPad} />
        </ScrollView>
      </SafeAreaView>
    );
  }

  // Upload step
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.uploadHeader}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
            <Ionicons name="arrow-back" size={20} color={Colors.textSecondary} />
          </TouchableOpacity>
          <Text style={styles.uploadTitle}>Progress Check-In</Text>
          <Text style={styles.uploadSubtitle}>
            Upload new photos so AI can measure your progress
          </Text>
        </View>

        {error && (
          <View style={styles.errorCard}>
            <Ionicons name="warning-outline" size={16} color={Colors.error} />
            <Text style={styles.errorText}>{error}</Text>
          </View>
        )}

        <View style={styles.tipCard}>
          <Ionicons name="camera-outline" size={16} color={Colors.primary} />
          <Text style={styles.tipText}>
            Match your original poses: front, back, and side. Same lighting if possible.
          </Text>
        </View>

        <View style={styles.photosRow}>
          {([
            { key: 'front' as PhotoKey, label: 'Front View' },
            { key: 'back' as PhotoKey, label: 'Back View' },
            { key: 'side' as PhotoKey, label: 'Side View' },
          ]).map(({ key, label }) => {
            const photo = photos[key];
            return (
              <TouchableOpacity
                key={key}
                onPress={() => pickPhoto(key)}
                activeOpacity={0.8}
                style={[styles.photoBox, photo && styles.photoBoxFilled]}
              >
                {photo ? (
                  <>
                    <Image source={{ uri: photo.uri }} style={styles.photoImg} />
                    <View style={styles.checkBadge}>
                      <Ionicons name="checkmark" size={12} color={Colors.white} />
                    </View>
                  </>
                ) : (
                  <View style={styles.photoPlaceholder}>
                    <Ionicons name="camera-outline" size={28} color={Colors.border} />
                    <Text style={styles.tapText}>Tap to upload</Text>
                  </View>
                )}
                <View style={styles.photoLabelRow}>
                  <Text style={[styles.photoLabel, photo && styles.photoLabelFilled]}>{label}</Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={startAnalysis}
          disabled={!allUploaded}
          style={[styles.analyzeBtn, !allUploaded && styles.analyzeBtnDisabled]}
        >
          <Text style={styles.analyzeBtnLabel}>Compare My Progress</Text>
          <Ionicons name="analytics-outline" size={18} color={Colors.white} />
        </TouchableOpacity>

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: 20 },
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    color: Colors.primary,
    fontSize: 26,
    fontWeight: '800',
    marginBottom: 20,
  },
  loadingTitle: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  loadingSubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginBottom: 32,
    textAlign: 'center',
  },
  loadingMsg: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  loadingNote: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
  uploadHeader: {
    marginBottom: 20,
    paddingTop: 8,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  uploadTitle: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 8,
  },
  uploadSubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    lineHeight: 21,
  },
  resultsHeader: {
    marginBottom: 24,
    paddingTop: 8,
  },
  resultsTitle: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 4,
  },
  resultsDate: {
    color: Colors.textMuted,
    fontSize: 13,
  },
  errorCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.error + '22',
    borderWidth: 1,
    borderColor: Colors.error + '44',
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: Colors.error,
    fontSize: 13,
    flex: 1,
    lineHeight: 19,
  },
  tipCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: Colors.primaryDark + '22',
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    borderRadius: 12,
    padding: 12,
    marginBottom: 20,
  },
  tipText: {
    flex: 1,
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
  },
  photosRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 24,
  },
  photoBox: {
    flex: 1,
    height: PHOTO_HEIGHT,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    overflow: 'hidden',
  },
  photoBoxFilled: {
    borderColor: Colors.primary,
  },
  photoImg: {
    flex: 1,
    width: '100%',
  },
  checkBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoPlaceholder: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  tapText: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
  },
  photoLabelRow: {
    padding: 6,
    alignItems: 'center',
    backgroundColor: Colors.surface,
  },
  photoLabel: {
    color: Colors.textMuted,
    fontSize: 10,
    fontWeight: '600',
  },
  photoLabelFilled: {
    color: Colors.primary,
  },
  scanLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: Colors.primary,
    shadowColor: Colors.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 6,
  },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
  },
  analyzeBtnDisabled: {
    opacity: 0.4,
  },
  analyzeBtnLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  section: {
    marginBottom: 24,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 10,
  },
  listCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    gap: 10,
  },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  greenDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.success,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  orangeDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: Colors.warning,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  listText: {
    color: Colors.text,
    fontSize: 14,
    flex: 1,
    fontWeight: '500',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: 14,
    fontStyle: 'italic',
    textAlign: 'center',
    padding: 8,
  },
  timelineCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    padding: 16,
  },
  timelineText: {
    color: Colors.text,
    fontSize: 14,
    lineHeight: 22,
  },
  coachCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    padding: 16,
  },
  aiBadge: {
    alignSelf: 'flex-start',
    backgroundColor: Colors.primary + '33',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    marginBottom: 10,
  },
  aiBadgeText: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  coachText: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 23,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '700',
  },
  bottomPad: { height: 32 },
});
