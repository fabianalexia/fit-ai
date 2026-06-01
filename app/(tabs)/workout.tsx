import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/colors';
import { getItem, setItem, KEYS } from '@/hooks/useStorage';
import RestTimer from '@/components/RestTimer';
import Button from '@/components/Button';
import {
  FitnessPlan,
  WorkoutDay,
  Exercise,
  LoggedExercise,
  LoggedSet,
  WorkoutLog,
} from '@/types';

const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

function todayDate(): string {
  return new Date().toISOString().split('T')[0];
}

export default function WorkoutScreen() {
  const [plan, setPlan] = useState<FitnessPlan | null>(null);
  const [todayWorkout, setTodayWorkout] = useState<WorkoutDay | null>(null);
  const [loggedExercises, setLoggedExercises] = useState<LoggedExercise[]>([]);
  const [existingLog, setExistingLog] = useState<WorkoutLog | null>(null);
  const [showTimer, setShowTimer] = useState(false);
  const [saving, setSaving] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const p = await getItem<FitnessPlan>(KEYS.FITNESS_PLAN);
    setPlan(p);
    if (p) {
      const dayName = DAYS[new Date().getDay()];
      const tw = p.weeklySchedule.find((d) => d.day === dayName) ?? null;
      setTodayWorkout(tw);

      const logs = (await getItem<WorkoutLog[]>(KEYS.WORKOUT_LOGS)) ?? [];
      const today = todayDate();
      const existing = logs.find((l) => l.date === today) ?? null;
      setExistingLog(existing);

      if (tw && !tw.isRest && !existing) {
        setLoggedExercises(
          tw.exercises.map((ex) => ({
            name: ex.name,
            targetSets: ex.sets,
            targetReps: ex.reps,
            sets: [],
            notes: '',
          }))
        );
      } else if (existing) {
        setLoggedExercises(existing.exercises);
      }
    }
  }

  function addSet(exIndex: number) {
    setLoggedExercises((prev) => {
      const next = [...prev];
      next[exIndex] = {
        ...next[exIndex],
        sets: [...next[exIndex].sets, { weight: '', reps: '' }],
      };
      return next;
    });
  }

  function updateSet(exIndex: number, setIndex: number, field: keyof LoggedSet, value: string) {
    setLoggedExercises((prev) => {
      const next = [...prev];
      const sets = [...next[exIndex].sets];
      sets[setIndex] = { ...sets[setIndex], [field]: value };
      next[exIndex] = { ...next[exIndex], sets };
      return next;
    });
  }

  function removeSet(exIndex: number, setIndex: number) {
    setLoggedExercises((prev) => {
      const next = [...prev];
      const sets = next[exIndex].sets.filter((_, i) => i !== setIndex);
      next[exIndex] = { ...next[exIndex], sets };
      return next;
    });
  }

  function updateNotes(exIndex: number, notes: string) {
    setLoggedExercises((prev) => {
      const next = [...prev];
      next[exIndex] = { ...next[exIndex], notes };
      return next;
    });
  }

  async function completeWorkout() {
    if (!todayWorkout) return;
    const hasAnyLog = loggedExercises.some((ex) => ex.sets.length > 0);
    if (!hasAnyLog) {
      Alert.alert('No sets logged', 'Log at least one set before completing the workout.');
      return;
    }

    setSaving(true);
    try {
      const log: WorkoutLog = {
        id: Date.now().toString(),
        date: todayDate(),
        dayName: todayWorkout.day,
        muscleGroup: todayWorkout.muscleGroup,
        exercises: loggedExercises,
        completed: true,
      };

      const logs = (await getItem<WorkoutLog[]>(KEYS.WORKOUT_LOGS)) ?? [];
      const filtered = logs.filter((l) => l.date !== todayDate());
      await setItem(KEYS.WORKOUT_LOGS, [...filtered, log]);
      setExistingLog(log);
      Alert.alert('Workout Complete!', 'Great work. Your session has been saved.');
    } catch {
      Alert.alert('Error', 'Could not save your workout.');
    } finally {
      setSaving(false);
    }
  }

  if (!plan) {
    return (
      <SafeAreaView style={styles.safe}>
        <View style={styles.emptyState}>
          <Text style={styles.emptyEmoji}>📋</Text>
          <Text style={styles.emptyTitle}>No plan yet</Text>
          <Text style={styles.emptySub}>Generate your plan on the Plan tab first</Text>
        </View>
      </SafeAreaView>
    );
  }

  const dayName = DAYS[new Date().getDay()];

  if (!todayWorkout || todayWorkout.isRest) {
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.pageHeader}>
            <Text style={styles.pageTitle}>Today's Workout</Text>
            <Text style={styles.dateLabel}>{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</Text>
          </View>
          <View style={styles.restCard}>
            <Text style={styles.restEmoji}>😴</Text>
            <Text style={styles.restTitle}>Rest Day</Text>
            <Text style={styles.restSub}>
              Recovery is part of the program. Let your muscles repair and grow stronger.
            </Text>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Today's Workout</Text>
          <Text style={styles.dateLabel}>
            {new Date().toLocaleDateString('en-US', {
              weekday: 'long',
              month: 'long',
              day: 'numeric',
            })}
          </Text>
        </View>

        <View style={styles.workoutBanner}>
          <View style={styles.bannerLeft}>
            <Text style={styles.bannerDay}>{todayWorkout.day}</Text>
            <Text style={styles.bannerMuscle}>{todayWorkout.muscleGroup}</Text>
          </View>
          <View style={styles.bannerRight}>
            {existingLog?.completed && (
              <View style={styles.completedBadge}>
                <Ionicons name="checkmark-circle" size={14} color={Colors.success} />
                <Text style={styles.completedText}>Done</Text>
              </View>
            )}
            <TouchableOpacity
              onPress={() => setShowTimer((v) => !v)}
              style={styles.timerToggle}
            >
              <Ionicons name="timer-outline" size={16} color={Colors.primary} />
              <Text style={styles.timerToggleLabel}>Timer</Text>
            </TouchableOpacity>
          </View>
        </View>

        {showTimer && <RestTimer />}

        {loggedExercises.map((ex, exIdx) => (
          <ExerciseLogger
            key={exIdx}
            exercise={ex}
            exIndex={exIdx}
            onAddSet={addSet}
            onUpdateSet={updateSet}
            onRemoveSet={removeSet}
            onUpdateNotes={updateNotes}
            locked={existingLog?.completed ?? false}
          />
        ))}

        {!existingLog?.completed && (
          <Button
            label="Complete Workout"
            onPress={completeWorkout}
            loading={saving}
            style={styles.completeBtn}
          />
        )}

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

function ExerciseLogger({
  exercise,
  exIndex,
  onAddSet,
  onUpdateSet,
  onRemoveSet,
  onUpdateNotes,
  locked,
}: {
  exercise: LoggedExercise;
  exIndex: number;
  onAddSet: (i: number) => void;
  onUpdateSet: (ei: number, si: number, f: keyof LoggedSet, v: string) => void;
  onRemoveSet: (ei: number, si: number) => void;
  onUpdateNotes: (i: number, v: string) => void;
  locked: boolean;
}) {
  return (
    <View style={styles.exerciseCard}>
      <View style={styles.exHeader}>
        <Text style={styles.exName}>{exercise.name}</Text>
        <Text style={styles.exTarget}>
          Target: {exercise.targetSets} × {exercise.targetReps}
        </Text>
      </View>

      <View style={styles.setsHeader}>
        <Text style={[styles.setCol, { flex: 0.4 }]}>Set</Text>
        <Text style={[styles.setCol, { flex: 1 }]}>Weight (lbs)</Text>
        <Text style={[styles.setCol, { flex: 1 }]}>Reps</Text>
        <View style={{ width: 28 }} />
      </View>

      {exercise.sets.map((set, si) => (
        <View key={si} style={styles.setRow}>
          <View style={[styles.setNumBadge, { flex: 0.4 }]}>
            <Text style={styles.setNum}>{si + 1}</Text>
          </View>
          <TextInput
            style={[styles.setInput, { flex: 1 }]}
            value={set.weight}
            onChangeText={(v) => onUpdateSet(exIndex, si, 'weight', v)}
            placeholder="0"
            placeholderTextColor={Colors.textMuted}
            keyboardType="decimal-pad"
            editable={!locked}
          />
          <TextInput
            style={[styles.setInput, { flex: 1 }]}
            value={set.reps}
            onChangeText={(v) => onUpdateSet(exIndex, si, 'reps', v)}
            placeholder="0"
            placeholderTextColor={Colors.textMuted}
            keyboardType="number-pad"
            editable={!locked}
          />
          {!locked && (
            <TouchableOpacity onPress={() => onRemoveSet(exIndex, si)} style={styles.removeBtn}>
              <Ionicons name="close-circle" size={20} color={Colors.textMuted} />
            </TouchableOpacity>
          )}
        </View>
      ))}

      {!locked && (
        <TouchableOpacity onPress={() => onAddSet(exIndex)} style={styles.addSetBtn}>
          <Ionicons name="add-circle-outline" size={16} color={Colors.primary} />
          <Text style={styles.addSetLabel}>Add Set</Text>
        </TouchableOpacity>
      )}

      <TextInput
        style={styles.notesInput}
        value={exercise.notes}
        onChangeText={(v) => onUpdateNotes(exIndex, v)}
        placeholder="Notes (optional)..."
        placeholderTextColor={Colors.textMuted}
        multiline
        numberOfLines={2}
        editable={!locked}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: 20, paddingBottom: 40 },
  pageHeader: { marginBottom: 20 },
  pageTitle: { color: Colors.text, fontSize: 26, fontWeight: '700' },
  dateLabel: { color: Colors.textSecondary, fontSize: 13, marginTop: 3 },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 40,
  },
  emptyEmoji: { fontSize: 48 },
  emptyTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  emptySub: { color: Colors.textSecondary, fontSize: 14, textAlign: 'center' },
  restCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    gap: 12,
  },
  restEmoji: { fontSize: 48 },
  restTitle: { color: Colors.text, fontSize: 22, fontWeight: '700' },
  restSub: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 22,
  },
  workoutBanner: {
    backgroundColor: Colors.primaryDark + '33',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  bannerLeft: {},
  bannerDay: { color: Colors.primary, fontSize: 13, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 },
  bannerMuscle: { color: Colors.text, fontSize: 18, fontWeight: '700', marginTop: 2 },
  bannerRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: Colors.success + '22',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  completedText: { color: Colors.success, fontSize: 12, fontWeight: '600' },
  timerToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary + '55',
  },
  timerToggleLabel: { color: Colors.primary, fontSize: 12, fontWeight: '600' },
  exerciseCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    marginBottom: 12,
  },
  exHeader: { marginBottom: 12 },
  exName: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  exTarget: { color: Colors.primary, fontSize: 12, fontWeight: '500', marginTop: 3 },
  setsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
    paddingHorizontal: 2,
    gap: 8,
  },
  setCol: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  setNumBadge: {
    height: 36,
    backgroundColor: Colors.surface,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setNum: { color: Colors.textSecondary, fontSize: 13, fontWeight: '600' },
  setInput: {
    height: 36,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 8,
    paddingHorizontal: 10,
    color: Colors.text,
    fontSize: 15,
    fontWeight: '500',
    textAlign: 'center',
  },
  removeBtn: {
    width: 28,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    marginTop: 4,
  },
  addSetLabel: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  notesInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    padding: 10,
    color: Colors.text,
    fontSize: 13,
    marginTop: 8,
    minHeight: 50,
  },
  completeBtn: { marginTop: 8 },
  bottomPad: { height: 24 },
});
