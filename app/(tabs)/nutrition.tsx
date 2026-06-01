import React, { useState, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router';
import { Colors } from '@/constants/colors';
import { getItem, setItem, KEYS } from '@/hooks/useStorage';
import ProgressBar from '@/components/ProgressBar';
import { generatePersonalizedMealPlan } from '@/utils/anthropic';
import {
  FitnessPlan,
  NutritionEntry,
  DailyNutritionLog,
  FoodPreferences,
  PersonalizedMealPlan,
  Cuisine,
  Dietary,
} from '@/types';

function todayKey(): string {
  return new Date().toISOString().split('T')[0];
}

function getTodayDayIndex(): number {
  const day = new Date().getDay(); // 0=Sun, 1=Mon ... 6=Sat
  return day === 0 ? 6 : day - 1; // convert to 0=Mon ... 6=Sun
}

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_ABBR = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

const CUISINE_OPTIONS: { value: Cuisine; label: string; emoji: string }[] = [
  { value: 'american', label: 'American', emoji: '🍔' },
  { value: 'mexican', label: 'Mexican', emoji: '🌮' },
  { value: 'asian', label: 'Asian', emoji: '🍜' },
  { value: 'mediterranean', label: 'Mediterranean', emoji: '🫒' },
  { value: 'any', label: 'Any', emoji: '🌍' },
];

const DIETARY_OPTIONS: { value: Dietary; label: string }[] = [
  { value: 'none', label: 'No Restrictions' },
  { value: 'vegetarian', label: 'Vegetarian' },
  { value: 'vegan', label: 'Vegan' },
  { value: 'gluten_free', label: 'Gluten-Free' },
  { value: 'dairy_free', label: 'Dairy-Free' },
];

const EMPTY_FORM = { name: '', calories: '', protein: '', carbs: '', fat: '' };

type ViewState = 'init' | 'setup' | 'generating' | 'main';

const GENERATING_MESSAGES = [
  'Finding your favorite ingredients...',
  'Building delicious meals...',
  'Crafting healthy recipes...',
  'Calculating your macros...',
  'Writing full recipes...',
  'Finalizing your 7-day plan...',
];

export default function NutritionScreen() {
  // Screen state
  const [viewState, setViewState] = useState<ViewState>('init');

  // Setup state
  const [foodInput, setFoodInput] = useState('');
  const [favoriteFoods, setFavoriteFoods] = useState<string[]>([]);
  const [cuisine, setCuisine] = useState<Cuisine>('any');
  const [dietary, setDietary] = useState<Dietary>('none');

  // Main data state
  const [fitnessPlan, setFitnessPlan] = useState<FitnessPlan | null>(null);
  const [personalPlan, setPersonalPlan] = useState<PersonalizedMealPlan | null>(null);
  const [preferences, setPreferences] = useState<FoodPreferences | null>(null);
  const [selectedDay, setSelectedDay] = useState(getTodayDayIndex());
  const [expandedMeal, setExpandedMeal] = useState<string | null>(null);
  const [generatingMsg, setGeneratingMsg] = useState(0);

  // Daily tracking state
  const [entries, setEntries] = useState<NutritionEntry[]>([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const msgInterval = useRef<ReturnType<typeof setInterval> | null>(null);

  useFocusEffect(
    useCallback(() => {
      initScreen();
    }, [])
  );

  async function initScreen() {
    const prefs = await getItem<FoodPreferences>(KEYS.FOOD_PREFERENCES);
    if (!prefs) {
      setViewState('setup');
      return;
    }
    setPreferences(prefs);

    const [fp, pp, logs] = await Promise.all([
      getItem<FitnessPlan>(KEYS.FITNESS_PLAN),
      getItem<PersonalizedMealPlan>(KEYS.PERSONALIZED_MEAL_PLAN),
      getItem<Record<string, DailyNutritionLog>>(KEYS.NUTRITION_LOGS),
    ]);

    setFitnessPlan(fp);
    setEntries(logs?.[todayKey()]?.entries ?? []);

    if (!pp) {
      await generatePlan(prefs, fp);
    } else {
      setPersonalPlan(pp);
      setViewState('main');
    }
  }

  async function generatePlan(prefs: FoodPreferences, fp: FitnessPlan | null) {
    setViewState('generating');
    startMsgCycle();

    const targets = fp?.nutrition ?? { calories: 2000, protein: 150, carbs: 200, fat: 70 };
    const goalText = (await getItem<any>(KEYS.USER_PROFILE))?.goalText ?? 'build muscle and stay healthy';

    try {
      const plan = await generatePersonalizedMealPlan(prefs, targets, goalText);
      await setItem(KEYS.PERSONALIZED_MEAL_PLAN, plan);
      setPersonalPlan(plan);
      setViewState('main');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to generate meal plan. Please try again.', [
        { text: 'Try Again', onPress: () => generatePlan(prefs, fp) },
        {
          text: 'Back to Setup',
          onPress: () => {
            setViewState('setup');
          },
        },
      ]);
      setViewState('setup');
    } finally {
      stopMsgCycle();
    }
  }

  function startMsgCycle() {
    setGeneratingMsg(0);
    msgInterval.current = setInterval(() => {
      setGeneratingMsg((i) => (i + 1) % GENERATING_MESSAGES.length);
    }, 2500);
  }

  function stopMsgCycle() {
    if (msgInterval.current) {
      clearInterval(msgInterval.current);
      msgInterval.current = null;
    }
  }

  function addFood() {
    const trimmed = foodInput.trim().toLowerCase();
    if (!trimmed || favoriteFoods.includes(trimmed)) {
      setFoodInput('');
      return;
    }
    setFavoriteFoods((prev) => [...prev, trimmed]);
    setFoodInput('');
  }

  function removeFood(food: string) {
    setFavoriteFoods((prev) => prev.filter((f) => f !== food));
  }

  async function handleSetupComplete() {
    if (favoriteFoods.length === 0) {
      Alert.alert('Add some foods', 'Please add at least one favorite food to continue.');
      return;
    }
    const prefs: FoodPreferences = { favoriteFoods, cuisine, dietary };
    await setItem(KEYS.FOOD_PREFERENCES, prefs);
    setPreferences(prefs);
    await generatePlan(prefs, fitnessPlan);
  }

  async function handleRegenerate() {
    if (!preferences) return;
    Alert.alert('Regenerate Meal Plan', 'This will create a fresh 7-day meal plan with your favorite foods.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Regenerate',
        onPress: async () => {
          const fp = await getItem<FitnessPlan>(KEYS.FITNESS_PLAN);
          setFitnessPlan(fp);
          await generatePlan(preferences, fp);
        },
      },
    ]);
  }

  async function handleEditPreferences() {
    Alert.alert(
      'Edit Preferences',
      'This will reset your food preferences and let you start over.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Reset',
          style: 'destructive',
          onPress: async () => {
            await Promise.all([
              setItem(KEYS.FOOD_PREFERENCES, null as any),
              setItem(KEYS.PERSONALIZED_MEAL_PLAN, null as any),
            ]);
            setPreferences(null);
            setPersonalPlan(null);
            setFavoriteFoods([]);
            setCuisine('any');
            setDietary('none');
            setViewState('setup');
          },
        },
      ]
    );
  }

  async function saveEntry() {
    const cal = parseFloat(form.calories) || 0;
    const pro = parseFloat(form.protein) || 0;
    const carb = parseFloat(form.carbs) || 0;
    const fat = parseFloat(form.fat) || 0;

    if (!form.name.trim() || cal === 0) {
      Alert.alert('Missing info', 'Please enter a name and calories.');
      return;
    }

    setSaving(true);
    try {
      const entry: NutritionEntry = {
        id: Date.now().toString(),
        name: form.name.trim(),
        calories: cal,
        protein: pro,
        carbs: carb,
        fat,
      };
      const logs = (await getItem<Record<string, DailyNutritionLog>>(KEYS.NUTRITION_LOGS)) ?? {};
      const today = todayKey();
      const existing = logs[today] ?? { date: today, entries: [] };
      const updated = { ...existing, entries: [...existing.entries, entry] };
      await setItem(KEYS.NUTRITION_LOGS, { ...logs, [today]: updated });
      setEntries(updated.entries);
      setForm(EMPTY_FORM);
      setModalVisible(false);
    } finally {
      setSaving(false);
    }
  }

  async function deleteEntry(id: string) {
    const logs = (await getItem<Record<string, DailyNutritionLog>>(KEYS.NUTRITION_LOGS)) ?? {};
    const today = todayKey();
    const existing = logs[today] ?? { date: today, entries: [] };
    const updated = { ...existing, entries: existing.entries.filter((e) => e.id !== id) };
    await setItem(KEYS.NUTRITION_LOGS, { ...logs, [today]: updated });
    setEntries(updated.entries);
  }

  // ── Loading init ──────────────────────────────────────────────────────────
  if (viewState === 'init') {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.primary} size="large" />
      </View>
    );
  }

  // ── Generating ────────────────────────────────────────────────────────────
  if (viewState === 'generating') {
    return (
      <View style={styles.generatingContainer}>
        <Text style={styles.genLogo}>FitAI</Text>
        <Text style={styles.genTitle}>Building your meal plan</Text>
        <Text style={styles.genSubtitle}>
          Creating 7 days of meals using your favorite foods
        </Text>

        {preferences && preferences.favoriteFoods.length > 0 && (
          <View style={styles.genFoodsRow}>
            {preferences.favoriteFoods.slice(0, 6).map((food) => (
              <View key={food} style={styles.genFoodChip}>
                <Text style={styles.genFoodText}>{food}</Text>
              </View>
            ))}
            {preferences.favoriteFoods.length > 6 && (
              <View style={styles.genFoodChip}>
                <Text style={styles.genFoodText}>+{preferences.favoriteFoods.length - 6}</Text>
              </View>
            )}
          </View>
        )}

        <View style={styles.genSpinner}>
          <ActivityIndicator color={Colors.primary} size="large" />
        </View>
        <Text style={styles.genMsg}>{GENERATING_MESSAGES[generatingMsg]}</Text>
        <Text style={styles.genNote}>This may take 20–40 seconds</Text>
      </View>
    );
  }

  // ── Setup ─────────────────────────────────────────────────────────────────
  if (viewState === 'setup') {
    return (
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView
          style={styles.flex}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
          <ScrollView
            contentContainerStyle={styles.setupContent}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.setupHeader}>
              <Text style={styles.setupLogo}>FitAI</Text>
              <Text style={styles.setupTitle}>What foods do you love?</Text>
              <Text style={styles.setupSubtitle}>
                We'll build a 7-day meal plan using your actual favorite foods
              </Text>
            </View>

            {/* Food input */}
            <View style={styles.setupSection}>
              <Text style={styles.setupLabel}>Add your favorite foods</Text>
              <View style={styles.foodInputRow}>
                <TextInput
                  style={styles.foodInput}
                  value={foodInput}
                  onChangeText={setFoodInput}
                  placeholder="e.g. chicken, rice, eggs..."
                  placeholderTextColor={Colors.textMuted}
                  returnKeyType="done"
                  onSubmitEditing={addFood}
                  autoCapitalize="none"
                />
                <TouchableOpacity
                  onPress={addFood}
                  style={[styles.addFoodBtn, !foodInput.trim() && styles.addFoodBtnDisabled]}
                  disabled={!foodInput.trim()}
                >
                  <Ionicons name="add" size={22} color={Colors.white} />
                </TouchableOpacity>
              </View>

              {favoriteFoods.length > 0 && (
                <View style={styles.chipsRow}>
                  {favoriteFoods.map((food) => (
                    <TouchableOpacity
                      key={food}
                      onPress={() => removeFood(food)}
                      style={styles.chip}
                      activeOpacity={0.7}
                    >
                      <Text style={styles.chipText}>{food}</Text>
                      <Ionicons name="close" size={12} color={Colors.primary} />
                    </TouchableOpacity>
                  ))}
                </View>
              )}

              {favoriteFoods.length === 0 && (
                <Text style={styles.chipHint}>
                  Type a food and press return or the + button to add it
                </Text>
              )}
            </View>

            {/* Cuisine preference */}
            <View style={styles.setupSection}>
              <Text style={styles.setupLabel}>Cuisine preference</Text>
              <View style={styles.cuisineGrid}>
                {CUISINE_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setCuisine(opt.value)}
                    style={[styles.cuisineBtn, cuisine === opt.value && styles.cuisineBtnActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.cuisineEmoji}>{opt.emoji}</Text>
                    <Text style={[styles.cuisineLabel, cuisine === opt.value && styles.cuisineLabelActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            {/* Dietary restrictions */}
            <View style={styles.setupSection}>
              <Text style={styles.setupLabel}>Dietary restrictions</Text>
              <View style={styles.dietaryRow}>
                {DIETARY_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.value}
                    onPress={() => setDietary(opt.value)}
                    style={[styles.dietaryBtn, dietary === opt.value && styles.dietaryBtnActive]}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.dietaryLabel, dietary === opt.value && styles.dietaryLabelActive]}>
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>

            <TouchableOpacity
              onPress={handleSetupComplete}
              style={[styles.buildBtn, favoriteFoods.length === 0 && styles.buildBtnDisabled]}
              disabled={favoriteFoods.length === 0}
              activeOpacity={0.85}
            >
              <Ionicons name="restaurant-outline" size={18} color={Colors.white} />
              <Text style={styles.buildBtnLabel}>Build My Meal Plan</Text>
            </TouchableOpacity>

            <View style={styles.bottomPad} />
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // ── Main ──────────────────────────────────────────────────────────────────
  const targets = fitnessPlan?.nutrition ?? {
    calories: personalPlan?.days[0]?.totalCalories ?? 2000,
    protein: personalPlan?.days[0]?.totalProtein ?? 150,
    carbs: personalPlan?.days[0]?.totalCarbs ?? 200,
    fat: personalPlan?.days[0]?.totalFat ?? 70,
  };

  const totals = entries.reduce(
    (acc, e) => ({
      calories: acc.calories + e.calories,
      protein: acc.protein + e.protein,
      carbs: acc.carbs + e.carbs,
      fat: acc.fat + e.fat,
    }),
    { calories: 0, protein: 0, carbs: 0, fat: 0 }
  );

  const remaining = Math.max(0, targets.calories - totals.calories);
  const currentDayPlan = personalPlan?.days[selectedDay];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.pageTitle}>Nutrition</Text>
            <Text style={styles.dateLabel}>
              {new Date().toLocaleDateString('en-US', {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
            </Text>
          </View>
          <TouchableOpacity onPress={() => setModalVisible(true)} style={styles.addBtn}>
            <Ionicons name="add" size={20} color={Colors.white} />
            <Text style={styles.addBtnLabel}>Log Meal</Text>
          </TouchableOpacity>
        </View>

        {/* Calorie summary */}
        <View style={styles.calorieCard}>
          <View style={styles.calRow}>
            <View style={styles.calItem}>
              <Text style={styles.calValue}>{Math.round(totals.calories)}</Text>
              <Text style={styles.calLabel}>Eaten</Text>
            </View>
            <View style={styles.calDivider} />
            <View style={styles.calItem}>
              <Text style={[styles.calValue, { color: Colors.primary }]}>{targets.calories}</Text>
              <Text style={styles.calLabel}>Target</Text>
            </View>
            <View style={styles.calDivider} />
            <View style={styles.calItem}>
              <Text
                style={[
                  styles.calValue,
                  { color: remaining > 0 ? Colors.success : Colors.error },
                ]}
              >
                {remaining}
              </Text>
              <Text style={styles.calLabel}>Remaining</Text>
            </View>
          </View>
        </View>

        {/* Macro bars */}
        <View style={styles.macroCard}>
          <ProgressBar
            label="Protein"
            current={Math.round(totals.protein)}
            target={targets.protein}
            unit="g"
            color="#EF4444"
          />
          <ProgressBar
            label="Carbohydrates"
            current={Math.round(totals.carbs)}
            target={targets.carbs}
            unit="g"
            color="#F59E0B"
          />
          <ProgressBar
            label="Fat"
            current={Math.round(totals.fat)}
            target={targets.fat}
            unit="g"
            color="#8B5CF6"
          />
        </View>

        {/* Personalized meal plan section */}
        {personalPlan && (
          <View style={styles.planSection}>
            <View style={styles.planSectionHeader}>
              <View>
                <Text style={styles.sectionTitle}>Your Meal Plan</Text>
                {preferences && (
                  <Text style={styles.planMeta}>
                    Based on: {preferences.favoriteFoods.slice(0, 3).join(', ')}
                    {preferences.favoriteFoods.length > 3
                      ? ` +${preferences.favoriteFoods.length - 3} more`
                      : ''}
                  </Text>
                )}
              </View>
              <View style={styles.planActions}>
                <TouchableOpacity onPress={handleRegenerate} style={styles.regenBtn}>
                  <Ionicons name="refresh" size={14} color={Colors.primary} />
                  <Text style={styles.regenLabel}>Regen</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={handleEditPreferences} style={styles.editPrefBtn}>
                  <Ionicons name="settings-outline" size={14} color={Colors.textMuted} />
                </TouchableOpacity>
              </View>
            </View>

            {/* Day selector */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.daySelector}
              contentContainerStyle={styles.daySelectorContent}
            >
              {DAYS.map((day, i) => {
                const isToday = i === getTodayDayIndex();
                const isSelected = i === selectedDay;
                return (
                  <TouchableOpacity
                    key={day}
                    onPress={() => {
                      setSelectedDay(i);
                      setExpandedMeal(null);
                    }}
                    style={[
                      styles.dayTab,
                      isSelected && styles.dayTabSelected,
                      isToday && !isSelected && styles.dayTabToday,
                    ]}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.dayTabText,
                        isSelected && styles.dayTabTextSelected,
                        isToday && !isSelected && styles.dayTabTextToday,
                      ]}
                    >
                      {DAY_ABBR[i]}
                    </Text>
                    {isToday && <View style={styles.todayDot} />}
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Day totals */}
            {currentDayPlan && (
              <>
                <View style={styles.dayTotalsRow}>
                  <DayMacro label="Calories" value={currentDayPlan.totalCalories} unit="kcal" color={Colors.primary} />
                  <DayMacro label="Protein" value={currentDayPlan.totalProtein} unit="g" color="#EF4444" />
                  <DayMacro label="Carbs" value={currentDayPlan.totalCarbs} unit="g" color="#F59E0B" />
                  <DayMacro label="Fat" value={currentDayPlan.totalFat} unit="g" color="#8B5CF6" />
                </View>

                {/* Meal cards */}
                <View style={styles.mealsContainer}>
                  {currentDayPlan.meals.map((meal, idx) => {
                    const mealKey = `${selectedDay}-${idx}`;
                    const isExpanded = expandedMeal === mealKey;
                    const mealLabels = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

                    return (
                      <View key={mealKey} style={styles.mealCard}>
                        <TouchableOpacity
                          onPress={() => setExpandedMeal(isExpanded ? null : mealKey)}
                          style={styles.mealHeader}
                          activeOpacity={0.8}
                        >
                          <View style={styles.mealLabelBadge}>
                            <Text style={styles.mealLabelText}>
                              {mealLabels[idx] ?? `Meal ${idx + 1}`}
                            </Text>
                          </View>
                          <View style={styles.mealHeaderCenter}>
                            <Text style={styles.mealName}>{meal.name}</Text>
                            <View style={styles.mealMacroRow}>
                              <Text style={styles.mealMacro}>
                                <Text style={{ color: Colors.primary }}>{meal.calories}</Text> kcal
                              </Text>
                              <Text style={styles.mealMacroDot}>·</Text>
                              <Text style={styles.mealMacro}>
                                <Text style={{ color: '#EF4444' }}>{meal.protein}g</Text> P
                              </Text>
                              <Text style={styles.mealMacroDot}>·</Text>
                              <Text style={styles.mealMacro}>
                                <Text style={{ color: '#F59E0B' }}>{meal.carbs}g</Text> C
                              </Text>
                              <Text style={styles.mealMacroDot}>·</Text>
                              <Text style={styles.mealMacro}>
                                <Text style={{ color: '#8B5CF6' }}>{meal.fat}g</Text> F
                              </Text>
                            </View>
                          </View>
                          <View style={styles.mealRight}>
                            <Text style={styles.prepTime}>{meal.prepTime}</Text>
                            <Ionicons
                              name={isExpanded ? 'chevron-up' : 'chevron-down'}
                              size={16}
                              color={Colors.textMuted}
                            />
                          </View>
                        </TouchableOpacity>

                        {isExpanded && (
                          <View style={styles.recipeSection}>
                            <View style={styles.recipeDivider} />

                            <Text style={styles.recipeHeading}>Ingredients</Text>
                            <View style={styles.ingredientsList}>
                              {meal.ingredients.map((ing, i) => (
                                <View key={i} style={styles.ingredientRow}>
                                  <View style={styles.ingredientDot} />
                                  <Text style={styles.ingredientText}>{ing}</Text>
                                </View>
                              ))}
                            </View>

                            <Text style={styles.recipeHeading}>Instructions</Text>
                            <Text style={styles.instructionsText}>{meal.instructions}</Text>
                          </View>
                        )}
                      </View>
                    );
                  })}
                </View>
              </>
            )}
          </View>
        )}

        {/* Daily food log */}
        <View style={styles.logSection}>
          <Text style={styles.sectionTitle}>Today's Food Log</Text>

          {entries.length === 0 ? (
            <View style={styles.emptyEntries}>
              <Text style={styles.emptyEmoji}>🍽️</Text>
              <Text style={styles.emptyTitle}>Nothing logged yet</Text>
              <Text style={styles.emptySub}>Tap "Log Meal" to track what you eat</Text>
            </View>
          ) : (
            <View style={styles.entriesList}>
              {entries.map((entry) => (
                <View key={entry.id} style={styles.entryRow}>
                  <View style={styles.entryLeft}>
                    <Text style={styles.entryName}>{entry.name}</Text>
                    <Text style={styles.entryMacros}>
                      P {entry.protein}g · C {entry.carbs}g · F {entry.fat}g
                    </Text>
                  </View>
                  <View style={styles.entryRight}>
                    <Text style={styles.entryCals}>{entry.calories} kcal</Text>
                    <TouchableOpacity onPress={() => deleteEntry(entry.id)}>
                      <Ionicons name="trash-outline" size={16} color={Colors.textMuted} />
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={styles.bottomPad} />
      </ScrollView>

      {/* Add Meal Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.modalOverlay}
        >
          <View style={styles.modalSheet}>
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Log Meal</Text>
              <TouchableOpacity
                onPress={() => {
                  setModalVisible(false);
                  setForm(EMPTY_FORM);
                }}
              >
                <Ionicons name="close" size={24} color={Colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
              <ModalField
                label="Meal name *"
                value={form.name}
                onChange={(v) => setForm((f) => ({ ...f, name: v }))}
                placeholder="e.g. Chicken & Rice"
                autoCapitalize="words"
              />
              <ModalField
                label="Calories *"
                value={form.calories}
                onChange={(v) => setForm((f) => ({ ...f, calories: v }))}
                placeholder="0"
                keyboardType="decimal-pad"
              />
              <View style={styles.modalRow}>
                <View style={styles.modalHalf}>
                  <ModalField
                    label="Protein (g)"
                    value={form.protein}
                    onChange={(v) => setForm((f) => ({ ...f, protein: v }))}
                    placeholder="0"
                    keyboardType="decimal-pad"
                  />
                </View>
                <View style={styles.modalHalf}>
                  <ModalField
                    label="Carbs (g)"
                    value={form.carbs}
                    onChange={(v) => setForm((f) => ({ ...f, carbs: v }))}
                    placeholder="0"
                    keyboardType="decimal-pad"
                  />
                </View>
              </View>
              <ModalField
                label="Fat (g)"
                value={form.fat}
                onChange={(v) => setForm((f) => ({ ...f, fat: v }))}
                placeholder="0"
                keyboardType="decimal-pad"
              />
            </ScrollView>

            <TouchableOpacity
              onPress={saveEntry}
              disabled={saving}
              style={[styles.saveBtn, saving && { opacity: 0.5 }]}
            >
              <Text style={styles.saveBtnLabel}>{saving ? 'Saving...' : 'Save Meal'}</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}

function DayMacro({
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
    <View style={styles.dayMacroItem}>
      <Text style={[styles.dayMacroValue, { color }]}>{value}</Text>
      <Text style={styles.dayMacroUnit}>{unit}</Text>
      <Text style={styles.dayMacroLabel}>{label}</Text>
    </View>
  );
}

function ModalField({
  label,
  value,
  onChange,
  placeholder,
  keyboardType = 'default',
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  keyboardType?: any;
  autoCapitalize?: any;
}) {
  return (
    <View style={styles.modalField}>
      <Text style={styles.modalLabel}>{label}</Text>
      <TextInput
        style={styles.modalInput}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={Colors.textMuted}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: Colors.background },
  flex: { flex: 1 },
  scroll: { flex: 1 },
  content: { padding: 20 },
  centered: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // ── Generating ────────────────────────────────────────────────────────────
  generatingContainer: {
    flex: 1,
    backgroundColor: Colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  genLogo: {
    color: Colors.primary,
    fontSize: 28,
    fontWeight: '800',
    marginBottom: 20,
  },
  genTitle: {
    color: Colors.text,
    fontSize: 24,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: 8,
  },
  genSubtitle: {
    color: Colors.textSecondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 21,
  },
  genFoodsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 32,
    paddingHorizontal: 16,
  },
  genFoodChip: {
    backgroundColor: Colors.primaryDark + '33',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: Colors.primary + '44',
  },
  genFoodText: {
    color: Colors.primary,
    fontSize: 13,
    fontWeight: '500',
  },
  genSpinner: {
    marginBottom: 20,
  },
  genMsg: {
    color: Colors.primary,
    fontSize: 15,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  genNote: {
    color: Colors.textMuted,
    fontSize: 12,
    textAlign: 'center',
  },

  // ── Setup ─────────────────────────────────────────────────────────────────
  setupContent: {
    flexGrow: 1,
    padding: 24,
    paddingBottom: 40,
  },
  setupHeader: {
    marginTop: 40,
    marginBottom: 28,
  },
  setupLogo: {
    color: Colors.primary,
    fontSize: 30,
    fontWeight: '800',
    letterSpacing: -0.5,
    marginBottom: 16,
  },
  setupTitle: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '700',
    marginBottom: 8,
  },
  setupSubtitle: {
    color: Colors.textSecondary,
    fontSize: 15,
    lineHeight: 22,
  },
  setupSection: {
    marginBottom: 24,
  },
  setupLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.3,
    marginBottom: 10,
  },
  foodInputRow: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 12,
  },
  foodInput: {
    flex: 1,
    backgroundColor: Colors.card,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 13,
    color: Colors.text,
    fontSize: 16,
  },
  addFoodBtn: {
    width: 48,
    backgroundColor: Colors.primary,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addFoodBtnDisabled: {
    opacity: 0.4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primaryDark + '22',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: Colors.primary + '55',
  },
  chipText: {
    color: Colors.primary,
    fontSize: 14,
    fontWeight: '500',
  },
  chipHint: {
    color: Colors.textMuted,
    fontSize: 12,
    fontStyle: 'italic',
  },
  cuisineGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  cuisineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  cuisineBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '22',
  },
  cuisineEmoji: {
    fontSize: 16,
  },
  cuisineLabel: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '500',
  },
  cuisineLabelActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  dietaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  dietaryBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
  },
  dietaryBtnActive: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '22',
  },
  dietaryLabel: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  dietaryLabelActive: {
    color: Colors.primary,
    fontWeight: '600',
  },
  buildBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: 14,
    paddingVertical: 16,
    marginTop: 8,
  },
  buildBtnDisabled: {
    opacity: 0.4,
  },
  buildBtnLabel: {
    color: Colors.white,
    fontSize: 17,
    fontWeight: '700',
  },

  // ── Main ──────────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  pageTitle: { color: Colors.text, fontSize: 26, fontWeight: '700' },
  dateLabel: { color: Colors.textSecondary, fontSize: 13, marginTop: 3 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: Colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 10,
  },
  addBtnLabel: { color: Colors.white, fontWeight: '600', fontSize: 14 },
  calorieCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 12,
  },
  calRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
  },
  calItem: { alignItems: 'center', flex: 1 },
  calValue: { color: Colors.text, fontSize: 26, fontWeight: '800' },
  calLabel: { color: Colors.textMuted, fontSize: 11, marginTop: 3 },
  calDivider: { width: 1, height: 36, backgroundColor: Colors.border },
  macroCard: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    marginBottom: 24,
    gap: 4,
  },

  // Plan section
  planSection: {
    marginBottom: 28,
  },
  planSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: 19,
    fontWeight: '700',
    marginBottom: 2,
  },
  planMeta: {
    color: Colors.textMuted,
    fontSize: 12,
  },
  planActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  regenBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.primary + '55',
    backgroundColor: Colors.primaryDark + '22',
  },
  regenLabel: {
    color: Colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  editPrefBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Day selector
  daySelector: {
    marginBottom: 12,
  },
  daySelectorContent: {
    gap: 8,
    paddingRight: 4,
  },
  dayTab: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.card,
    alignItems: 'center',
    minWidth: 56,
    position: 'relative',
  },
  dayTabSelected: {
    borderColor: Colors.primary,
    backgroundColor: Colors.primaryDark + '33',
  },
  dayTabToday: {
    borderColor: Colors.primary + '55',
  },
  dayTabText: {
    color: Colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  dayTabTextSelected: {
    color: Colors.primary,
  },
  dayTabTextToday: {
    color: Colors.primaryLight,
  },
  todayDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.primary,
    marginTop: 3,
  },

  // Day totals
  dayTotalsRow: {
    flexDirection: 'row',
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 12,
    marginBottom: 12,
  },
  dayMacroItem: {
    flex: 1,
    alignItems: 'center',
  },
  dayMacroValue: {
    fontSize: 18,
    fontWeight: '800',
  },
  dayMacroUnit: {
    color: Colors.textMuted,
    fontSize: 10,
    marginTop: 1,
  },
  dayMacroLabel: {
    color: Colors.textSecondary,
    fontSize: 10,
    fontWeight: '500',
    marginTop: 2,
  },

  // Meal cards
  mealsContainer: {
    gap: 8,
  },
  mealCard: {
    backgroundColor: Colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: Colors.border,
    overflow: 'hidden',
  },
  mealHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    gap: 10,
  },
  mealLabelBadge: {
    backgroundColor: Colors.primary + '22',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  mealLabelText: {
    color: Colors.primary,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  mealHeaderCenter: {
    flex: 1,
  },
  mealName: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  mealMacroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    flexWrap: 'wrap',
  },
  mealMacro: {
    color: Colors.textMuted,
    fontSize: 11,
  },
  mealMacroDot: {
    color: Colors.border,
    fontSize: 11,
  },
  mealRight: {
    alignItems: 'flex-end',
    gap: 4,
  },
  prepTime: {
    color: Colors.textMuted,
    fontSize: 11,
    fontWeight: '500',
  },

  // Recipe section
  recipeSection: {
    paddingHorizontal: 14,
    paddingBottom: 14,
  },
  recipeDivider: {
    height: 1,
    backgroundColor: Colors.border,
    marginBottom: 12,
  },
  recipeHeading: {
    color: Colors.textSecondary,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: 8,
  },
  ingredientsList: {
    gap: 5,
    marginBottom: 14,
  },
  ingredientRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  ingredientDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: Colors.primary,
    marginTop: 6,
    flexShrink: 0,
  },
  ingredientText: {
    color: Colors.text,
    fontSize: 13,
    flex: 1,
    lineHeight: 19,
  },
  instructionsText: {
    color: Colors.text,
    fontSize: 13,
    lineHeight: 21,
    marginBottom: 4,
  },

  // Log section
  logSection: {
    marginBottom: 16,
  },
  emptyEntries: {
    alignItems: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  emptyEmoji: { fontSize: 36 },
  emptyTitle: { color: Colors.text, fontSize: 16, fontWeight: '700' },
  emptySub: { color: Colors.textSecondary, fontSize: 13 },
  entriesList: { marginTop: 10, gap: 8 },
  entryRow: {
    backgroundColor: Colors.card,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
  },
  entryLeft: { flex: 1 },
  entryName: { color: Colors.text, fontSize: 15, fontWeight: '600', marginBottom: 3 },
  entryMacros: { color: Colors.textMuted, fontSize: 12 },
  entryRight: { alignItems: 'flex-end', gap: 6 },
  entryCals: { color: Colors.primary, fontWeight: '700', fontSize: 14 },
  bottomPad: { height: 24 },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: Colors.card,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '85%',
  },
  modalHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: Colors.border,
    alignSelf: 'center',
    marginBottom: 16,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  modalTitle: { color: Colors.text, fontSize: 20, fontWeight: '700' },
  modalRow: { flexDirection: 'row', gap: 12 },
  modalHalf: { flex: 1 },
  modalField: { marginBottom: 16 },
  modalLabel: { color: Colors.textSecondary, fontSize: 13, fontWeight: '500', marginBottom: 8 },
  modalInput: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: Colors.text,
    fontSize: 16,
  },
  saveBtn: {
    backgroundColor: Colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 8,
  },
  saveBtnLabel: { color: Colors.white, fontWeight: '700', fontSize: 16 },
});
