import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Image,
  TouchableOpacity,
  Dimensions,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/colors';
import { analyzePhysique } from '@/utils/anthropic';
import { UserProfile } from '@/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PHOTO_HEIGHT = 200;

const LOADING_MESSAGES = [
  'Analyzing muscle development...',
  'Identifying weak points...',
  'Comparing proportions and symmetry...',
  'Building your personalized plan...',
  'Calculating your timeline...',
  'Finalizing your analysis...',
];

export default function OnboardingStep4() {
  const router = useRouter();
  const [msgIndex, setMsgIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [uris, setUris] = useState<{ front?: string; back?: string; side?: string }>({});
  const scanAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const hasRun = useRef(false);

  useEffect(() => {
    const scanLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(scanAnim, {
          toValue: 1,
          duration: 2200,
          useNativeDriver: true,
        }),
        Animated.timing(scanAnim, {
          toValue: 0,
          duration: 0,
          useNativeDriver: true,
        }),
      ])
    );
    scanLoop.start();
    return () => scanLoop.stop();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setMsgIndex((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 2800);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (hasRun.current) return;
    hasRun.current = true;
    runAnalysis();
  }, []);

  async function runAnalysis() {
    try {
      const photosRaw = await AsyncStorage.getItem('@fitai_onboarding_photos');
      const step1Raw = await AsyncStorage.getItem('@fitai_onboarding_step1');
      const step2Raw = await AsyncStorage.getItem('@fitai_onboarding_step2');

      if (!photosRaw || !step1Raw || !step2Raw) {
        throw new Error('Missing onboarding data. Please start over.');
      }

      const photosData = JSON.parse(photosRaw);
      const step1 = JSON.parse(step1Raw);
      const step2 = JSON.parse(step2Raw);

      setUris({
        front: photosData.frontUri,
        back: photosData.backUri,
        side: photosData.sideUri,
      });

      const profile: Pick<
        UserProfile,
        'goalText' | 'timeline' | 'name' | 'age' | 'weight' | 'height' | 'trainingDays' | 'equipment'
      > = {
        goalText: step1.goalText,
        timeline: step1.timeline,
        name: step2.name,
        age: step2.age,
        weight: step2.weight,
        height: step2.height,
        trainingDays: step2.trainingDays,
        equipment: step2.equipment,
      };

      const analysis = await analyzePhysique(
        { front: photosData.front, back: photosData.back, side: photosData.side },
        profile
      );

      await AsyncStorage.setItem('@fitai_onboarding_analysis', JSON.stringify(analysis));
      router.replace('/onboarding/step5');
    } catch (err: any) {
      setError(err.message || 'Analysis failed. Please try again.');
    }
  }

  const translateY = scanAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, PHOTO_HEIGHT - 3],
  });

  if (error) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorIcon}>⚠️</Text>
        <Text style={styles.errorTitle}>Analysis Failed</Text>
        <Text style={styles.errorMsg}>{error}</Text>
        <TouchableOpacity
          onPress={() => {
            setError(null);
            hasRun.current = false;
            runAnalysis();
          }}
          style={styles.retryBtn}
        >
          <Text style={styles.retryLabel}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.logo}>FitAI</Text>
      <Text style={styles.title}>Analyzing your physique</Text>
      <Text style={styles.subtitle}>Our AI is studying your photos</Text>

      <View style={styles.photosRow}>
        {(['front', 'back', 'side'] as const).map((key) => (
          <View key={key} style={styles.photoBox}>
            {uris[key] ? (
              <Image source={{ uri: uris[key] }} style={styles.photoImg} />
            ) : (
              <View style={styles.photoPlaceholder} />
            )}
            <Animated.View
              style={[styles.scanLine, { transform: [{ translateY }] }]}
            />
          </View>
        ))}
      </View>

      <View style={styles.msgContainer}>
        <Animated.Text style={[styles.loadingMsg, { opacity: fadeAnim }]}>
          {LOADING_MESSAGES[msgIndex]}
        </Animated.Text>
      </View>

      <View style={styles.dotsContainer}>
        <Text style={styles.dotsText}>● ● ●</Text>
      </View>

      <Text style={styles.note}>This may take 20–40 seconds</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  logo: {
    color: Colors.primary,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 24,
  },
  title: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    marginBottom: 36,
    textAlign: 'center',
  },
  photosRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 40,
    width: '100%',
  },
  photoBox: {
    flex: 1,
    height: PHOTO_HEIGHT,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
  },
  photoImg: {
    flex: 1,
    width: '100%',
  },
  photoPlaceholder: {
    flex: 1,
    backgroundColor: Colors.card,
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
    elevation: 4,
  },
  msgContainer: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  loadingMsg: {
    color: Colors.primary,
    fontSize: 16,
    fontWeight: '600',
    textAlign: 'center',
  },
  dotsContainer: {
    marginBottom: 24,
  },
  dotsText: {
    color: Colors.primary + '88',
    fontSize: 10,
    letterSpacing: 4,
  },
  note: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },
  errorContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 32,
  },
  errorIcon: {
    fontSize: 48,
    marginBottom: 16,
  },
  errorTitle: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 12,
  },
  errorMsg: {
    color: Colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
  },
  retryBtn: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
    backgroundColor: Colors.primary,
  },
  retryLabel: {
    color: Colors.white,
    fontSize: 16,
    fontWeight: '600',
  },
});
