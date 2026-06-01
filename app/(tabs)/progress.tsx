import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import { VictoryChart, VictoryLine, VictoryAxis, VictoryScatter } from 'victory-native';
import { Colors } from '@/constants/colors';
import { getItem, setItem, KEYS } from '@/hooks/useStorage';
import { generateWeeklyCheckIn } from '@/utils/anthropic';
import { BodyAnalysis, BodyweightEntry, CheckInRecord, WorkoutLog, UserProfile } from '@/types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const CHART_WIDTH = SCREEN_WIDTH - 48;

function todayDate(): string {
  return new Date().toISOString().split('T')[0];
}

function computeStreak(logs: WorkoutLog[]): number {
  const completedDates = new Set(logs.filter((l) => l.completed).map((l) => l.date));
  let streak = 0;
  const d = new Date();
  while (true) {
    const key = d.toISOString().split('T')[0];
    if (completedDates.has(key)) {
      streak++;
      d.setDate(d.getDate() - 1);
    } else {
      break;
    }
  }
  return streak;
}

function getLast7Days(logs: WorkoutLog[]): WorkoutLog[] {
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 7);
  return logs.filter((l) => new Date(l.date) >= cutoff);
}

export default function ProgressScreen() {
  const router = useRouter();
  const [bwLog, setBwLog] = useState<BodyweightEntry[]>([]);
  const [workoutLogs, setWorkoutLogs] = useState<WorkoutLog[]>([]);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [analysis, setAnalysis] = useState<BodyAnalysis | null>(null);
  const [checkInHistory, setCheckInHistory] = useState<CheckInRecord[]>([]);
  const [bwInput, setBwInput] = useState('');
  const [selectedExercise, setSelectedExercise] = useState('');
  const [aiCheckIn, setAiCheckIn] = useState<string | null>(null);
  const [checkInLoading, setCheckInLoading] = useState(false);
  const [streak, setStreak] = useState(0);
  const [showHistory, setShowHistory] = useState(false);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [])
  );

  async function loadData() {
    const p = await getItem<UserProfile>(KEYS.USER_PROFILE);
    setProfile(p);
    const bw = (await getItem<BodyweightEntry[]>(KEYS.BODYWEIGHT_LOG)) ?? [];
    setBwLog(bw);
    const logs = (await getItem<WorkoutLog[]>(KEYS.WORKOUT_LOGS)) ?? [];
    setWorkoutLogs(logs);
    setStreak(computeStreak(logs));
    const an = await getItem<BodyAnalysis>(KEYS.BODY_ANALYSIS);
    setAnalysis(an);
    const history = (await getItem<CheckInRecord[]>(KEYS.CHECK_IN_HISTORY)) ?? [];
    setCheckInHistory(history);
  }

  async function logBodyweight() {
    const w = parseFloat(bwInput);
    if (!w || w <= 0) return;
    const entry: BodyweightEntry = { date: todayDate(), weight: w };
    const existing = bwLog.filter((e) => e.date !== todayDate());
    const updated = [...existing, entry].sort((a, b) => a.date.localeCompare(b.date));
    await setItem(KEYS.BODYWEIGHT_LOG, updated);
    setBwLog(updated);
    setBwInput('');
  }

  async function fetchAiCheckIn() {
    if (!profile) return;
    setCheckInLoading(true);
    try {
      const recent = getLast7Days(workoutLogs);
      const feedback = await generateWeeklyCheckIn(profile, recent);
      setAiCheckIn(feedback);
    } catch (err: any) {
      setAiCheckIn(`Error: ${err.message}`);
    } finally {
      setCheckInLoading(false);
    }
  }

  const bwChartData = bwLog.map((e, i) => ({ x: i + 1, y: e.weight }));

  const allExerciseNames = Array.from(
    new Set(workoutLogs.flatMap((l) => l.exercises.map((e) => e.name)))
  ).sort();

  const strengthData = selectedExercise
    ? workoutLogs
        .filter((l) => l.exercises.some((e) => e.name === selectedExercise))
        .map((l, i) => {
          const ex = l.exercises.find((e) => e.name === selectedExercise)!;
          const maxWeight = Math.max(0, ...ex.sets.map((s) => parseFloat(s.weight) || 0));
          return { x: i + 1, y: maxWeight, date: l.date };
        })
        .filter((d) => d.y > 0)
    : [];

  const totalWorkouts = workoutLogs.filter((l) => l.completed).length;

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.pageHeader}>
          <Text style={styles.pageTitle}>Progress</Text>
          {analysis && (
            <TouchableOpacity
              onPress={() => router.push('/check-in')}
              style={styles.checkInBtn}
              activeOpacity={0.8}
            >
              <Ionicons name="camera-outline" size={16} color={Colors.white} />
              <Text style={styles.checkInBtnLabel}>Check In</Text>
            </TouchableOpacity>
          )}
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{streak}</Text>
            <Text style={styles.statLabel}>Day Streak 🔥</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{totalWorkouts}</Text>
            <Text style={styles.statLabel}>Total Workouts</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>
              {bwLog.length > 0 ? bwLog[bwLog.length - 1].weight : '—'}
            </Text>
            <Text style={styles.statLabel}>Current Weight</Text>
          </View>
        </View>

        {/* Check-In History */}
        {checkInHistory.length > 0 && (
          <View style={styles.section}>
            <TouchableOpacity
              onPress={() => setShowHistory((v) => !v)}
              style={styles.historyToggle}
              activeOpacity={0.8}
            >
              <Text style={styles.sectionTitle}>Photo Check-Ins</Text>
              <View style={styles.historyBadge}>
                <Text style={styles.historyBadgeText}>{checkInHistory.length}</Text>
              </View>
              <Ionicons
                name={showHistory ? 'chevron-up' : 'chevron-down'}
                size={16}
                color={Colors.textMuted}
                style={styles.historyChevron}
              />
            </TouchableOpacity>

            {showHistory &&
              checkInHistory.map((record) => (
                <View key={record.id} style={styles.checkInCard}>
                  <View style={styles.checkInCardHeader}>
                    <Text style={styles.checkInCardDate}>{record.date}</Text>
                    <View style={styles.aiBadge}>
                      <Text style={styles.aiBadgeText}>AI Check-In</Text>
                    </View>
                  </View>

                  {record.improved.length > 0 && (
                    <View style={styles.checkInRow}>
                      <Text style={styles.checkInRowLabel}>Improved:</Text>
                      <Text style={styles.checkInRowGreen}>{record.improved.join(', ')}</Text>
                    </View>
                  )}
                  {record.stillNeedsWork.length > 0 && (
                    <View style={styles.checkInRow}>
                      <Text style={styles.checkInRowLabel}>Needs work:</Text>
                      <Text style={styles.checkInRowOrange}>{record.stillNeedsWork.join(', ')}</Text>
                    </View>
                  )}
                  <Text style={styles.checkInCoach}>{record.coachNotes}</Text>
                </View>
              ))}
          </View>
        )}

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Bodyweight</Text>
          <View style={styles.logWeightRow}>
            <TextInput
              style={styles.weightInput}
              value={bwInput}
              onChangeText={setBwInput}
              placeholder="Enter today's weight (lbs)"
              placeholderTextColor={Colors.textMuted}
              keyboardType="decimal-pad"
              returnKeyType="done"
            />
            <TouchableOpacity onPress={logBodyweight} style={styles.logBtn}>
              <Ionicons name="add" size={20} color={Colors.white} />
            </TouchableOpacity>
          </View>

          {bwChartData.length >= 2 ? (
            <View style={styles.chartContainer}>
              <VictoryChart
                width={CHART_WIDTH}
                height={200}
                padding={{ top: 16, bottom: 48, left: 52, right: 20 }}
              >
                <VictoryAxis
                  tickFormat={(t: number) => {
                    const e = bwLog[t - 1];
                    return e ? e.date.slice(5) : '';
                  }}
                  style={{
                    axis: { stroke: Colors.border },
                    tickLabels: { fill: Colors.textMuted, fontSize: 9 },
                    grid: { stroke: 'transparent' },
                  }}
                />
                <VictoryAxis
                  dependentAxis
                  style={{
                    axis: { stroke: Colors.border },
                    tickLabels: { fill: Colors.textMuted, fontSize: 10 },
                    grid: { stroke: Colors.border, strokeDasharray: '4,4' },
                  }}
                />
                <VictoryLine
                  data={bwChartData}
                  interpolation="monotoneX"
                  style={{ data: { stroke: Colors.primary, strokeWidth: 2.5 } }}
                />
                <VictoryScatter
                  data={bwChartData}
                  size={4}
                  style={{ data: { fill: Colors.primary } }}
                />
              </VictoryChart>
            </View>
          ) : (
            <View style={styles.chartEmpty}>
              <Text style={styles.chartEmptyText}>Log at least 2 weigh-ins to see your chart</Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Strength Progress</Text>
          {allExerciseNames.length === 0 ? (
            <Text style={styles.noDataText}>Log workouts to track strength progress</Text>
          ) : (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.exercisePicker}
              >
                {allExerciseNames.map((name) => (
                  <TouchableOpacity
                    key={name}
                    onPress={() => setSelectedExercise(name)}
                    style={[styles.exChip, selectedExercise === name && styles.exChipActive]}
                  >
                    <Text
                      style={[
                        styles.exChipText,
                        selectedExercise === name && styles.exChipTextActive,
                      ]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              {selectedExercise && strengthData.length >= 2 ? (
                <View style={styles.chartContainer}>
                  <VictoryChart
                    width={CHART_WIDTH}
                    height={200}
                    padding={{ top: 16, bottom: 48, left: 52, right: 20 }}
                  >
                    <VictoryAxis
                      tickFormat={(t: number) => {
                        const d = strengthData[t - 1];
                        return d ? d.date.slice(5) : '';
                      }}
                      style={{
                        axis: { stroke: Colors.border },
                        tickLabels: { fill: Colors.textMuted, fontSize: 9 },
                        grid: { stroke: 'transparent' },
                      }}
                    />
                    <VictoryAxis
                      dependentAxis
                      style={{
                        axis: { stroke: Colors.border },
                        tickLabels: { fill: Colors.textMuted, fontSize: 10 },
                        grid: { stroke: Colors.border, strokeDasharray: '4,4' },
                      }}
                    />
                    <VictoryLine
                      data={strengthData}
                      interpolation="monotoneX"
                      style={{ data: { stroke: '#8B5CF6', strokeWidth: 2.5 } }}
                    />
                    <VictoryScatter
                      data={strengthData}
                      size={4}
                      style={{ data: { fill: '#8B5CF6' } }}
                    />
                  </VictoryChart>
                  <Text style={styles.chartCaption}>Max weight per session (lbs)</Text>
                </View>
              ) : selectedExercise ? (
                <View style={styles.chartEmpty}>
                  <Text style={styles.chartEmptyText}>Need at least 2 logged sessions</Text>
                </View>
              ) : null}
            </>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Weekly AI Check-in</Text>
          <Text style={styles.sectionSub}>Your coach reviews last 7 days and gives feedback</Text>

          <TouchableOpacity
            onPress={fetchAiCheckIn}
            disabled={checkInLoading}
            style={styles.aiCheckInBtn}
          >
            {checkInLoading ? (
              <ActivityIndicator color={Colors.primary} size="small" />
            ) : (
              <>
                <Ionicons name="chatbubble-ellipses-outline" size={18} color={Colors.primary} />
                <Text style={styles.aiCheckInBtnLabel}>
                  {aiCheckIn ? 'Get New Check-in' : 'Get AI Check-in'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {aiCheckIn && (
            <View style={styles.checkInBubble}>
              <View style={styles.aiBadge}>
                <Text style={styles.aiBadgeText}>AI Coach</Text>
              </View>
              <Text style={styles.checkInText}>{aiCheckIn}</Text>
            </View>
          )}
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  scroll: { flex: 1 },
  content: { padding: 20 },
  pageHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  pageTitle: { color: Colors.text, fontSize: 26, fontWeight: '700' },
  checkInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 20,
  },
  checkInBtnLabel: {
    color: Colors.white,
    fontSize: 14,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 14,
    padding: 14,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  statValue: { color: Colors.text, fontSize: 22, fontWeight: '800' },
  statLabel: { color: Colors.textMuted, fontSize: 10, marginTop: 4, textAlign: 'center' },
  section: {
    marginBottom: 32,
  },
  sectionTitle: { color: Colors.text, fontSize: 20, fontWeight: '700', marginBottom: 4 },
  sectionSub: { color: Colors.textMuted, fontSize: 13, marginBottom: 14 },
  historyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  historyBadge: {
    backgroundColor: Colors.primary,
    borderRadius: 10,
    paddingHorizontal: 7,
    paddingVertical: 2,
    marginLeft: 8,
  },
  historyBadgeText: {
    color: Colors.white,
    fontSize: 11,
    fontWeight: '700',
  },
  historyChevron: {
    marginLeft: 'auto',
  },
  checkInCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.primary + '33',
    padding: 14,
    marginBottom: 10,
    gap: 8,
  },
  checkInCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  checkInCardDate: {
    color: Colors.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  checkInRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  checkInRowLabel: {
    color: Colors.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  checkInRowGreen: {
    color: Colors.success,
    fontSize: 13,
    flex: 1,
  },
  checkInRowOrange: {
    color: Colors.warning,
    fontSize: 13,
    flex: 1,
  },
  checkInCoach: {
    color: Colors.textSecondary,
    fontSize: 13,
    lineHeight: 20,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: 8,
    marginTop: 4,
  },
  logWeightRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 16,
  },
  weightInput: {
    flex: 1,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 15,
  },
  logBtn: {
    width: 46,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartContainer: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
    paddingTop: 8,
  },
  chartEmpty: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 32,
    alignItems: 'center',
  },
  chartEmptyText: {
    color: Colors.textMuted,
    fontSize: 13,
    textAlign: 'center',
  },
  chartCaption: {
    color: Colors.textMuted,
    fontSize: 11,
    textAlign: 'center',
    paddingBottom: 10,
  },
  noDataText: {
    color: Colors.textMuted,
    fontSize: 14,
    marginTop: 8,
  },
  exercisePicker: {
    marginBottom: 12,
  },
  exChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    marginRight: 8,
  },
  exChipActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#8B5CF6' + '22',
  },
  exChipText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  exChipTextActive: {
    color: '#8B5CF6',
  },
  aiCheckInBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.primary + '55',
    backgroundColor: Colors.primaryDark + '22',
    marginBottom: 14,
    justifyContent: 'center',
  },
  aiCheckInBtnLabel: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  checkInBubble: {
    backgroundColor: Colors.card,
    borderRadius: 16,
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
  checkInText: {
    color: Colors.text,
    fontSize: 15,
    lineHeight: 24,
  },
  bottomPad: { height: 24 },
});
