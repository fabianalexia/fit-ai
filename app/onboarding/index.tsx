import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TouchableOpacity,
} from 'react-native';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Colors } from '@/constants/colors';
import Button from '@/components/Button';

type Timeline = '3_months' | '6_months' | '1_year' | 'no_rush';

const TIMELINES: { value: Timeline; label: string; sub: string }[] = [
  { value: '3_months', label: '3 Months', sub: 'Aggressive pace' },
  { value: '6_months', label: '6 Months', sub: 'Steady progress' },
  { value: '1_year', label: '1 Year', sub: 'Long-term transformation' },
  { value: 'no_rush', label: 'No Rush', sub: 'Sustainable lifestyle' },
];

function StepDots({ current }: { current: number }) {
  return (
    <View style={styles.stepRow}>
      {[1, 2, 3, 4, 5].map((s) => (
        <View key={s} style={[styles.dot, s === current && styles.dotActive]} />
      ))}
    </View>
  );
}

export default function OnboardingStep1() {
  const router = useRouter();
  const [goalText, setGoalText] = useState('');
  const [timeline, setTimeline] = useState<Timeline | null>(null);

  const canContinue = goalText.trim().length > 5 && timeline !== null;

  async function handleNext() {
    await AsyncStorage.setItem(
      '@fitai_onboarding_step1',
      JSON.stringify({ goalText: goalText.trim(), timeline })
    );
    router.push('/onboarding/step2');
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.logo}>FitAI</Text>
          <StepDots current={1} />
          <Text style={styles.title}>What's your goal?</Text>
          <Text style={styles.subtitle}>Describe it in your own words</Text>
        </View>

        <View style={styles.form}>
          <TextInput
            style={styles.goalInput}
            value={goalText}
            onChangeText={setGoalText}
            placeholder="e.g. I want to build muscle but stay lean, especially grow my shoulders and back"
            placeholderTextColor={Colors.textMuted}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            returnKeyType="done"
          />

          <Text style={styles.label}>Timeline expectation</Text>
          <View style={styles.timelineGrid}>
            {TIMELINES.map((t) => {
              const isSelected = timeline === t.value;
              return (
                <TouchableOpacity
                  key={t.value}
                  onPress={() => setTimeline(t.value)}
                  activeOpacity={0.8}
                  style={[styles.timelineBtn, isSelected && styles.timelineBtnActive]}
                >
                  <Text style={[styles.timelineLabel, isSelected && styles.timelineLabelActive]}>
                    {t.label}
                  </Text>
                  <Text style={[styles.timelineSub, isSelected && styles.timelineSubActive]}>
                    {t.sub}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <Button
          label="Next"
          onPress={handleNext}
          disabled={!canContinue}
          style={styles.btn}
        />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: Colors.background },
  container: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  header: {
    marginBottom: 32,
    marginTop: 48,
  },
  logo: {
    color: Colors.primary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 20,
  },
  stepRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 24,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.border,
  },
  dotActive: {
    backgroundColor: Colors.primary,
    width: 24,
  },
  title: {
    color: Colors.text,
    fontSize: 28,
    fontWeight: '700',
    marginBottom: 8,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 16,
  },
  form: {
    flex: 1,
    gap: 20,
    marginBottom: 32,
  },
  goalInput: {
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 16,
    color: Colors.text,
    fontSize: 16,
    lineHeight: 24,
    minHeight: 120,
  },
  label: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  timelineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  timelineBtn: {
    width: '47%',
    backgroundColor: Colors.card,
    borderWidth: 1.5,
    borderColor: Colors.border,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
  },
  timelineBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '22',
  },
  timelineLabel: {
    color: Colors.text,
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 3,
  },
  timelineLabelActive: {
    color: Colors.primary,
  },
  timelineSub: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  timelineSubActive: {
    color: Colors.primaryLight,
  },
  btn: {},
});
