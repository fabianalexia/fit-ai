import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/colors';
import { getItem, setItem, KEYS } from '@/hooks/useStorage';
import { generateFitnessPlan } from '@/utils/anthropic';
import { UserProfile, FitnessPlan, WorkoutDay, Exercise } from '@/types';

export default function PlanScreen() {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [plan, setPlan] = useState<FitnessPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expandedDays, setExpandedDays] = useState<Set<string>>(new Set());

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const p = await getItem<UserProfile>(KEYS.USER_PROFILE);
    setProfile(p);
    const saved = await getItem<FitnessPlan>(KEYS.FITNESS_PLAN);
    if (saved) {
      setPlan(saved);
    } else if (p) {
      await fetchPlan(p);
    }
  }

  async function fetchPlan(p: UserProfile) {
    setLoading(true);
    setError(null);
    try {
      const newPlan = await generateFitnessPlan(p);
      setPlan(newPlan);
      await setItem(KEYS.FITNESS_PLAN, newPlan);
    } catch (err: any) {
      setError(err.message || 'Failed to generate plan. Check your API key.');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenerate() {
    if (!profile) return;
    Alert.alert(
      'Regenerate Plan',
      'This will create a new personalized plan. Your logged workouts will not be affected.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Regenerate',
          onPress: async () => {
            setPlan(null);
            await fetchPlan(profile);
          },
        },
      ]
    );
  }

  function toggleDay(day: string) {
    setExpandedDays((prev) => {
      const next = new Set(prev);
      if (next.has(day)) {
        next.delete(day);
      } else {
        next.add(day);
      }
      return next;
    });
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator color={Colors.primary} size="large" />
          <Text style={styles.loadingTitle}>Building your plan</Text>
          <Text style={styles.loadingSubtitle}>
            AI is creating your personalized workout and nutrition plan...
          </Text>
        </View>
      </SafeAreaView>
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
          <View>
            <Text style={styles.logo}>FitAI</Text>
            {profile && (
              <Text style={styles.greeting}>
                Hey {profile.name.split(' ')[0]} 👋
              </Text>
            )}
          </View>
          {plan && (
            <TouchableOpacity onPress={handleRegenerate} style={styles.regenBtn}>
              <Ionicons name="refresh" size={16} color={Colors.primary} />
              <Text style={styles.regenLabel}>Regenerate</Text>
            </TouchableOpacity>
          )}
        </View>

        {error && (
          <View style={styles.errorCard}>
            <Ionicons name="warning-outline" size={20} color={Colors.error} />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity onPress={() => profile && fetchPlan(profile)} style={styles.retryBtn}>
              <Text style={styles.retryLabel}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}

        {!plan && !loading && !error && (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyEmoji}>🏋️</Text>
            <Text style={styles.emptyTitle}>No plan yet</Text>
            <Text style={styles.emptySubtitle}>Complete your profile to generate your AI plan</Text>
          </View>
        )}

        {plan && (
          <>
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Weekly Workout Schedule</Text>
              <Text style={styles.sectionSub}>
                Generated {new Date(plan.generatedAt).toLocaleDateString()}
              </Text>
            </View>

            {plan.weeklySchedule.map((day) => (
              <DayCard
                key={day.day}
                day={day}
                expanded={expandedDays.has(day.day)}
                onToggle={() => toggleDay(day.day)}
              />
            ))}

            <View style={styles.divider} />

            <NutritionSection plan={plan} />
          </>
        )}

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

function DayCard({
  day,
  expanded,
  onToggle,
}: {
  day: WorkoutDay;
  expanded: boolean;
  onToggle: () => void;
}) {
  const today = new Date().toLocaleDateString('en-US', { weekday: 'long' });
  const isToday = day.day === today;

  return (
    <TouchableOpacity
      onPress={day.isRest ? undefined : onToggle}
      activeOpacity={day.isRest ? 1 : 0.8}
      style={[styles.dayCard, isToday && styles.dayCardToday, day.isRest && styles.dayCardRest]}
    >
      <View style={styles.dayHeader}>
        <View style={styles.dayLeft}>
          <View style={[styles.dayBadge, day.isRest && styles.dayBadgeRest, isToday && styles.dayBadgeToday]}>
            <Text style={[styles.dayBadgeText, isToday && styles.dayBadgeTextToday]}>
              {day.day.slice(0, 3).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={styles.dayName}>
              {day.day}
              {isToday && <Text style={styles.todayTag}> • Today</Text>}
            </Text>
            <Text style={[styles.muscleGroup, day.isRest && styles.restLabel]}>
              {day.isRest ? 'Rest & Recovery' : day.muscleGroup}
            </Text>
          </View>
        </View>
        {!day.isRest && (
          <View style={styles.dayRight}>
            <Text style={styles.exerciseCount}>{day.exercises.length} exercises</Text>
            <Ionicons
              name={expanded ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={Colors.textMuted}
            />
          </View>
        )}
      </View>

      {expanded && !day.isRest && (
        <View style={styles.exerciseList}>
          {day.exercises.map((ex, i) => (
            <ExerciseRow key={i} exercise={ex} index={i} />
          ))}
        </View>
      )}
    </TouchableOpacity>
  );
}

function ExerciseRow({ exercise, index }: { exercise: Exercise; index: number }) {
  const [showTip, setShowTip] = useState(false);
  return (
    <View style={styles.exerciseRow}>
      <View style={styles.exNumBadge}>
        <Text style={styles.exNum}>{index + 1}</Text>
      </View>
      <View style={styles.exInfo}>
        <Text style={styles.exName}>{exercise.name}</Text>
        <View style={styles.exMeta}>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{exercise.sets} sets</Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{exercise.reps} reps</Text>
          </View>
          <View style={styles.chip}>
            <Text style={styles.chipText}>{exercise.rest} rest</Text>
          </View>
        </View>
        <TouchableOpacity onPress={() => setShowTip((v) => !v)} style={styles.tipToggle}>
          <Ionicons name="bulb-outline" size={12} color={Colors.warning} />
          <Text style={styles.tipToggleLabel}>Coach tip</Text>
        </TouchableOpacity>
        {showTip && <Text style={styles.tipText}>{exercise.tip}</Text>}
      </View>
    </View>
  );
}

function NutritionSection({ plan }: { plan: FitnessPlan }) {
  const { nutrition } = plan;
  return (
    <View>
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Nutrition Plan</Text>
        <Text style={styles.sectionSub}>Daily targets to match your goal</Text>
      </View>

      <View style={styles.macroGrid}>
        <MacroCard label="Calories" value={nutrition.calories} unit="kcal" color={Colors.primary} />
        <MacroCard label="Protein" value={nutrition.protein} unit="g" color="#EF4444" />
        <MacroCard label="Carbs" value={nutrition.carbs} unit="g" color="#F59E0B" />
        <MacroCard label="Fat" value={nutrition.fat} unit="g" color="#8B5CF6" />
      </View>

      <Text style={styles.mealsTitle}>Sample Meal Plan</Text>
      {nutrition.meals.map((meal, i) => (
        <View key={i} style={styles.mealRow}>
          <View style={styles.mealLeft}>
            <Text style={styles.mealName}>{meal.name}</Text>
            <Text style={styles.mealMacros}>
              P {meal.protein}g · C {meal.carbs}g · F {meal.fat}g
            </Text>
          </View>
          <Text style={styles.mealCals}>{meal.calories} kcal</Text>
        </View>
      ))}
    </View>
  );
}

function MacroCard({
  label,
  value,
  unit,
  color,
}: {
  label: string;
  value: number;
  unit: string;
  color: string;
}) {
  return (
    <View style={styles.macroCard}>
      <Text style={[styles.macroValue, { color }]}>{value}</Text>
      <Text style={styles.macroUnit}>{unit}</Text>
      <Text style={styles.macroLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: 20 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  logo: {
    color: Colors.primary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  greeting: {
    color: Colors.textSecondary,
    fontSize: 14,
    marginTop: 2,
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: Colors.primary + '55',
    backgroundColor: Colors.primaryDark + '22',
  },
  regenLabel: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '600',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 40,
    gap: 16,
  },
  loadingTitle: {
    color: Colors.text,
    fontSize: 22,
    fontWeight: '700',
    marginTop: 8,
  },
  loadingSubtitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
  },
  errorCard: {
    backgroundColor: Colors.error + '22',
    borderWidth: 1,
    borderColor: Colors.error + '44',
    borderRadius: 14,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  errorText: {
    color: Colors.error,
    fontSize: 14,
    flex: 1,
    lineHeight: 20,
  },
  retryBtn: {
    marginTop: 8,
    width: '100%',
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.error,
    alignItems: 'center',
  },
  retryLabel: {
    color: Colors.error,
    fontWeight: '600',
    fontSize: 13,
  },
  emptyCard: {
    alignItems: 'center',
    padding: 48,
    gap: 12,
  },
  emptyEmoji: { fontSize: 48 },
  emptyTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  emptySubtitle: { color: Colors.textSecondary, fontSize: 14, textAlign: 'center' },
  section: {
    marginBottom: 14,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '700',
  },
  sectionSub: {
    color: Colors.textMuted,
    fontSize: 12,
    marginTop: 3,
  },
  dayCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: 10,
    overflow: 'hidden',
  },
  dayCardToday: {
    borderColor: Colors.primary + '66',
  },
  dayCardRest: {
    opacity: 0.6,
  },
  dayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 14,
  },
  dayLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  dayBadge: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBadgeRest: {
    backgroundColor: Colors.surface,
  },
  dayBadgeToday: {
    backgroundColor: Colors.primary,
  },
  dayBadgeText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
  },
  dayBadgeTextToday: {
    color: Colors.white,
  },
  dayName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
  },
  todayTag: {
    color: Colors.primary,
    fontSize: 13,
  },
  muscleGroup: {
    color: Colors.textSecondary,
    fontSize: 13,
    marginTop: 2,
  },
  restLabel: {
    color: Colors.textMuted,
    fontStyle: 'italic',
  },
  dayRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  exerciseCount: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  exerciseList: {
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 8,
    gap: 12,
  },
  exerciseRow: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 8,
  },
  exNumBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.primaryDark + '44',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  exNum: {
    color: Colors.primary,
    fontSize: 11,
    fontWeight: '700',
  },
  exInfo: { flex: 1 },
  exName: {
    color: Colors.text,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 6,
  },
  exMeta: {
    flexDirection: 'row',
    gap: 6,
    flexWrap: 'wrap',
  },
  chip: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    backgroundColor: Colors.surface,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
  },
  tipToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  tipToggleLabel: {
    color: Colors.warning,
    fontSize: 11,
    fontWeight: '500',
  },
  tipText: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 4,
    fontStyle: 'italic',
    backgroundColor: Colors.warning + '11',
    padding: 8,
    borderRadius: 8,
    borderLeftWidth: 2,
    borderLeftColor: Colors.warning,
  },
  divider: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: 24,
  },
  macroGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 20,
  },
  macroCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  macroValue: {
    fontSize: 22,
    fontWeight: '800',
  },
  macroUnit: {
    color: Colors.textMuted,
    fontSize: 11,
    marginTop: 1,
  },
  macroLabel: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 4,
  },
  mealsTitle: {
    color: Colors.text,
    fontSize: 17,
    fontWeight: '600',
    marginBottom: 12,
  },
  mealRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: Colors.card,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  mealLeft: { flex: 1, marginRight: 12 },
  mealName: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  mealMacros: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  mealCals: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  bottomPad: { height: 24 },
});
