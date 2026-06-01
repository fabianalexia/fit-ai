import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors } from '@/constants/colors';
import { KEYS, setItem } from '@/hooks/useStorage';
import { BodyAnalysis, BodyPhotos, UserProfile } from '@/types';

export default function OnboardingStep5() {
  const router = useRouter();
  const [analysis, setAnalysis] = useState<BodyAnalysis | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    const raw = await AsyncStorage.getItem('@fitai_onboarding_analysis');
    if (raw) setAnalysis(JSON.parse(raw));
  }

  async function handleStart() {
    if (!analysis) return;
    setSaving(true);
    try {
      const step1Raw = await AsyncStorage.getItem('@fitai_onboarding_step1');
      const step2Raw = await AsyncStorage.getItem('@fitai_onboarding_step2');
      const photosRaw = await AsyncStorage.getItem('@fitai_onboarding_photos');

      const step1 = step1Raw ? JSON.parse(step1Raw) : {};
      const step2 = step2Raw ? JSON.parse(step2Raw) : {};
      const photosData = photosRaw ? JSON.parse(photosRaw) : {};

      const profile: UserProfile = {
        name: step2.name || '',
        age: step2.age || '',
        weight: step2.weight || '',
        height: step2.height || '',
        goalText: step1.goalText || '',
        timeline: step1.timeline || '6_months',
        trainingDays: step2.trainingDays || 3,
        equipment: step2.equipment || 'full_gym',
        // defaults for backward-compatible tabs
        goal: 'build_muscle',
        experience: 'intermediate',
      };

      const photos: BodyPhotos = {
        front: photosData.front || '',
        back: photosData.back || '',
        side: photosData.side || '',
        capturedAt: new Date().toISOString(),
      };

      await setItem(KEYS.USER_PROFILE, profile);
      await setItem(KEYS.BODY_ANALYSIS, analysis);
      await setItem(KEYS.BODY_PHOTOS, photos);

      await AsyncStorage.multiRemove([
        '@fitai_onboarding_step1',
        '@fitai_onboarding_step2',
        '@fitai_onboarding_photos',
        '@fitai_onboarding_analysis',
      ]);

      router.replace('/(tabs)/plan');
    } catch (err) {
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  if (!analysis) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>FitAI</Text>
          <Text style={styles.headerTitle}>Your Body Analysis</Text>
          <Text style={styles.headerSub}>Based on your physique photos + goals</Text>
        </View>

        {/* Section 1: Physique Overview */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Physique Overview</Text>
          <View style={styles.bfCard}>
            <View style={styles.bfBadge}>
              <Text style={styles.bfLabel}>Estimated Body Fat</Text>
              <Text style={styles.bfValue}>{analysis.bodyFatEstimate}</Text>
            </View>
          </View>
          <Text style={styles.assessmentText}>{analysis.overallAssessment}</Text>
        </View>

        {/* Section 2: Strong Points */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Strong Points</Text>
          <View style={styles.listCard}>
            {analysis.strongPoints.map((point, i) => (
              <View key={i} style={styles.listRow}>
                <View style={styles.greenDot}>
                  <Ionicons name="checkmark" size={12} color={Colors.white} />
                </View>
                <Text style={styles.listText}>{point}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Section 3: Needs Work */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Needs Work</Text>
          <View style={styles.listCard}>
            {analysis.weakPoints.map((point, i) => (
              <View key={i} style={styles.weakRow}>
                <View style={styles.weakHeader}>
                  <View style={styles.orangeDot}>
                    <Ionicons name="warning" size={10} color={Colors.white} />
                  </View>
                  <Text style={styles.weakMuscle}>{point.muscle}</Text>
                </View>
                <Text style={styles.weakExplanation}>{point.explanation}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Section 4: Timeline */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Timeline</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            <View style={styles.timelineScroll}>
              {analysis.timeline.map((item, i) => (
                <View key={i} style={styles.milestoneCard}>
                  <View style={styles.monthBadge}>
                    <Text style={styles.monthLabel}>Month {item.month}</Text>
                  </View>
                  <Text style={styles.milestoneText}>{item.milestone}</Text>
                  {i < analysis.timeline.length - 1 && (
                    <View style={styles.connector} />
                  )}
                </View>
              ))}
            </View>
          </ScrollView>
        </View>

        {/* Section 5: Custom Plan */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Your Custom Plan</Text>
          <Text style={styles.planSub}>Prioritizes your underdeveloped muscles</Text>
          <View style={styles.planCard}>
            <Text style={styles.planText}>{analysis.workoutPlan}</Text>
          </View>
        </View>

        <TouchableOpacity
          onPress={handleStart}
          disabled={saving}
          style={[styles.startBtn, saving && styles.startBtnDisabled]}
        >
          {saving ? (
            <ActivityIndicator color={Colors.white} size="small" />
          ) : (
            <>
              <Text style={styles.startBtnLabel}>Start My Plan</Text>
              <Ionicons name="arrow-forward" size={18} color={Colors.white} />
            </>
          )}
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
  },
  header: {
    marginBottom: 28,
    marginTop: 8,
  },
  logo: {
    color: Colors.primary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 12,
  },
  headerTitle: {
    color: Colors.text,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 6,
  },
  headerSub: {
    color: Colors.textSecondary,
    fontSize: 14,
  },
  section: {
    marginBottom: 28,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
  },
  bfCard: {
    backgroundColor: Colors.primaryDark + '22',
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    borderRadius: 14,
    padding: 16,
    marginBottom: 12,
    alignItems: 'flex-start',
  },
  bfBadge: {
    gap: 4,
  },
  bfLabel: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
  },
  bfValue: {
    color: Colors.text,
    fontSize: 28,
    fontWeight: '800',
  },
  assessmentText: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 23,
  },
  listCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 12,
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
  listText: {
    color: Colors.text,
    fontSize: 15,
    flex: 1,
    fontWeight: '500',
  },
  weakRow: {
    gap: 6,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  weakHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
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
  weakMuscle: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  weakExplanation: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginLeft: 28,
  },
  timelineScroll: {
    flexDirection: 'row',
    gap: 0,
    paddingRight: 20,
  },
  milestoneCard: {
    width: 160,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    marginRight: 10,
    position: 'relative',
  },
  monthBadge: {
    backgroundColor: Colors.primary + '22',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignSelf: 'flex-start',
    marginBottom: 8,
  },
  monthLabel: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  milestoneText: {
    color: Colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
  connector: {
    display: 'none',
  },
  planSub: {
    color: Colors.textMuted,
    fontSize: 13,
    marginBottom: 12,
    marginTop: -8,
  },
  planCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
  },
  planText: {
    color: Colors.text,
    fontSize: 14,
    lineHeight: 22,
  },
  startBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 16,
    paddingVertical: 17,
    marginTop: 8,
  },
  startBtnDisabled: {
    opacity: 0.6,
  },
  startBtnLabel: {
    color: Colors.white,
    fontSize: 17,
    fontWeight: '700',
  },
  bottomPad: { height: 32 },
});
