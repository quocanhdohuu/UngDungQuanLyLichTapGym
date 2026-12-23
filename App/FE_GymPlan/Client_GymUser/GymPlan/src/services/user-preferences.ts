import AsyncStorage from "@react-native-async-storage/async-storage";

const CUSTOM_TARGETS_KEY = "@gymplan/custom_nutrition_targets";
const WATER_LOG_PREFIX = "@gymplan/water_";
const SAVED_MEALS_KEY = "@gymplan/saved_meals";
const EXERCISE_NOTES_KEY = "@gymplan/exercise_notes";
const SET_TAGS_PREFIX = "@gymplan/set_tags_";

export type SetTag = "N" | "W" | "D" | "F";

export interface CustomNutritionTargets {
  enabled: boolean;
  targetKcal: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  trainingDayBonusKcal: number; // +kcal ngày tập (ưu tiên carb)
  restDayDeltaKcal: number; // +/- kcal ngày nghỉ (vd -150)
}

export interface SavedMealItem {
  ingredientId: number;
  code: string;
  nameVi: string;
  category: string;
  grams: number;
  kcalPerGram: number;
  proteinPerGram: number;
  carbPerGram: number;
  fatPerGram: number;
}

export interface SavedMealTemplate {
  id: string;
  title: string;
  mealType: "BREAKFAST" | "LUNCH" | "DINNER" | "SNACK" | "PRE_WORKOUT" | "POST_WORKOUT";
  totalKcal: number;
  totalProtein: number;
  totalCarb: number;
  totalFat: number;
  items: SavedMealItem[];
  note?: string | null;
}

export const userPreferences = {
  // ===== Custom Macro & TDEE Targets =====
  async getCustomTargets(): Promise<CustomNutritionTargets | null> {
    try {
      const raw = await AsyncStorage.getItem(CUSTOM_TARGETS_KEY);
      return raw ? (JSON.parse(raw) as CustomNutritionTargets) : null;
    } catch {
      return null;
    }
  },
  async saveCustomTargets(targets: CustomNutritionTargets): Promise<void> {
    await AsyncStorage.setItem(CUSTOM_TARGETS_KEY, JSON.stringify(targets));
  },
  async clearCustomTargets(): Promise<void> {
    await AsyncStorage.removeItem(CUSTOM_TARGETS_KEY);
  },

  // ===== Water Intake per YYYY-MM-DD =====
  async getWaterMl(date: string): Promise<number> {
    try {
      const raw = await AsyncStorage.getItem(`${WATER_LOG_PREFIX}${date}`);
      const val = Number(raw || 0);
      return Number.isFinite(val) && val > 0 ? val : 0;
    } catch {
      return 0;
    }
  },
  async setWaterMl(date: string, ml: number): Promise<number> {
    const safe = Math.max(0, Math.min(10000, Math.round(ml)));
    await AsyncStorage.setItem(`${WATER_LOG_PREFIX}${date}`, String(safe));
    return safe;
  },

  // ===== Saved Favorite Meals ("Bữa quen thuộc") =====
  async getSavedMeals(): Promise<SavedMealTemplate[]> {
    try {
      const raw = await AsyncStorage.getItem(SAVED_MEALS_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },
  async addSavedMeal(meal: Omit<SavedMealTemplate, "id">): Promise<SavedMealTemplate[]> {
    const current = await userPreferences.getSavedMeals();
    const next: SavedMealTemplate[] = [
      { ...meal, id: `meal_${Date.now()}` },
      ...current.filter((m) => m.title !== meal.title),
    ].slice(0, 20);
    await AsyncStorage.setItem(SAVED_MEALS_KEY, JSON.stringify(next));
    return next;
  },
  async deleteSavedMeal(id: string): Promise<SavedMealTemplate[]> {
    const current = await userPreferences.getSavedMeals();
    const next = current.filter((m) => m.id !== id);
    await AsyncStorage.setItem(SAVED_MEALS_KEY, JSON.stringify(next));
    return next;
  },

  // ===== Personal Exercise Notes =====
  async getExerciseNote(exerciseId: number): Promise<string> {
    try {
      const raw = await AsyncStorage.getItem(EXERCISE_NOTES_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      return map[String(exerciseId)] || "";
    } catch {
      return "";
    }
  },
  async setExerciseNote(exerciseId: number, note: string): Promise<void> {
    try {
      const raw = await AsyncStorage.getItem(EXERCISE_NOTES_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      const trimmed = note.trim();
      if (trimmed) {
        map[String(exerciseId)] = trimmed;
      } else {
        delete map[String(exerciseId)];
      }
      await AsyncStorage.setItem(EXERCISE_NOTES_KEY, JSON.stringify(map));
    } catch {
      // Ignore storage error
    }
  },

  // ===== Set Type Tags (W / N / D / F) per session =====
  async getSetTags(sessionId: number): Promise<Record<string, SetTag>> {
    try {
      const raw = await AsyncStorage.getItem(`${SET_TAGS_PREFIX}${sessionId}`);
      return raw ? (JSON.parse(raw) as Record<string, SetTag>) : {};
    } catch {
      return {};
    }
  },
  async setSetTag(sessionId: number, exerciseId: number, setNumber: number, tag: SetTag): Promise<Record<string, SetTag>> {
    const map = await userPreferences.getSetTags(sessionId);
    const key = `${exerciseId}:${setNumber}`;
    map[key] = tag;
    await AsyncStorage.setItem(`${SET_TAGS_PREFIX}${sessionId}`, JSON.stringify(map));
    return map;
  },
};
