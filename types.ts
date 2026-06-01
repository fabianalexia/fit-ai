export interface UserProfile {
  name: string;
  age: string;
  weight: string;
  height: string;
  goalText: string;
  timeline: '3_months' | '6_months' | '1_year' | 'no_rush';
  trainingDays: number;
  equipment: 'full_gym' | 'dumbbells_only' | 'home_gym' | 'no_equipment';
  // kept for plan-generation & profile screen compatibility
  goal: 'lose_fat' | 'build_muscle' | 'get_stronger' | 'athletic_performance';
  experience: 'beginner' | 'intermediate' | 'advanced';
}

export interface BodyAnalysis {
  bodyFatEstimate: string;
  overallAssessment: string;
  strongPoints: string[];
  weakPoints: Array<{ muscle: string; explanation: string }>;
  timeline: Array<{ month: number; milestone: string }>;
  workoutPlan: string;
  analyzedAt: string;
}

export interface BodyPhotos {
  front: string; // base64
  back: string;
  side: string;
  capturedAt: string;
}

export interface CheckInRecord {
  id: string;
  date: string;
  improved: string[];
  stillNeedsWork: string[];
  updatedTimeline: string;
  coachNotes: string;
}

export interface Exercise {
  name: string;
  sets: number;
  reps: string;
  rest: string;
  tip: string;
}

export interface WorkoutDay {
  day: string;
  muscleGroup: string;
  isRest: boolean;
  exercises: Exercise[];
}

export interface Meal {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface NutritionPlan {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  meals: Meal[];
}

export interface FitnessPlan {
  weeklySchedule: WorkoutDay[];
  nutrition: NutritionPlan;
  generatedAt: string;
}

export interface LoggedSet {
  weight: string;
  reps: string;
}

export interface LoggedExercise {
  name: string;
  targetSets: number;
  targetReps: string;
  sets: LoggedSet[];
  notes: string;
}

export interface WorkoutLog {
  id: string;
  date: string;
  dayName: string;
  muscleGroup: string;
  exercises: LoggedExercise[];
  completed: boolean;
}

export interface NutritionEntry {
  id: string;
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
}

export interface DailyNutritionLog {
  date: string;
  entries: NutritionEntry[];
}

export interface BodyweightEntry {
  date: string;
  weight: number;
}

export type Cuisine = 'american' | 'mexican' | 'asian' | 'mediterranean' | 'any';
export type Dietary = 'none' | 'vegetarian' | 'vegan' | 'gluten_free' | 'dairy_free';

export interface FoodPreferences {
  favoriteFoods: string[];
  cuisine: Cuisine;
  dietary: Dietary;
}

export interface MealRecipe {
  name: string;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  ingredients: string[];
  instructions: string;
  prepTime: string;
}

export interface DayMealPlan {
  day: string;
  meals: MealRecipe[];
  totalCalories: number;
  totalProtein: number;
  totalCarbs: number;
  totalFat: number;
}

export interface PersonalizedMealPlan {
  days: DayMealPlan[];
  generatedAt: string;
}
