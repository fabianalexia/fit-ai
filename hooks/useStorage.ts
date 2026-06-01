import AsyncStorage from '@react-native-async-storage/async-storage';

export const KEYS = {
  USER_PROFILE: '@fitai_user_profile',
  FITNESS_PLAN: '@fitai_fitness_plan',
  WORKOUT_LOGS: '@fitai_workout_logs',
  NUTRITION_LOGS: '@fitai_nutrition_logs',
  BODYWEIGHT_LOG: '@fitai_bodyweight_log',
  BODY_ANALYSIS: '@fitai_body_analysis',
  BODY_PHOTOS: '@fitai_body_photos',
  CHECK_IN_HISTORY: '@fitai_checkin_history',
  FOOD_PREFERENCES: '@fitai_food_preferences',
  PERSONALIZED_MEAL_PLAN: '@fitai_personalized_meal_plan',
} as const;

export async function getItem<T>(key: string): Promise<T | null> {
  try {
    const value = await AsyncStorage.getItem(key);
    if (!value) return null;
    return JSON.parse(value) as T;
  } catch {
    return null;
  }
}

export async function setItem<T>(key: string, value: T): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

export async function removeItem(key: string): Promise<void> {
  await AsyncStorage.removeItem(key);
}

export async function clearAll(): Promise<void> {
  await AsyncStorage.multiRemove(Object.values(KEYS));
}
