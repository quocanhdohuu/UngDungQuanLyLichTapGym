import { AnalyzeImageResponse } from "./nutrition-api";

export type MealSlotType =
  | "BREAKFAST"
  | "LUNCH"
  | "DINNER"
  | "SNACK"
  | "PRE_WORKOUT"
  | "POST_WORKOUT";

interface ScanStore {
  analysis: AnalyzeImageResponse | null;
  imageUri: string | null;
  mealDate: string | null;
  editingMealLogId: number | null;
  initialMealType: MealSlotType | null;
  initialNote: string | null;
}

let currentStore: ScanStore = {
  analysis: null,
  imageUri: null,
  mealDate: null,
  editingMealLogId: null,
  initialMealType: null,
  initialNote: null,
};

export const setNutritionScanResult = (
  result: AnalyzeImageResponse,
  uri: string | null = null,
  mealDate: string | null = null,
  options?: {
    editingMealLogId?: number | null;
    initialMealType?: MealSlotType | null;
    initialNote?: string | null;
  }
) => {
  currentStore = {
    analysis: result,
    imageUri: uri,
    mealDate: mealDate || currentStore.mealDate,
    editingMealLogId: options?.editingMealLogId ?? null,
    initialMealType: options?.initialMealType ?? null,
    initialNote: options?.initialNote ?? null,
  };
};

export const setPendingMealDate = (mealDate: string | null) => {
  currentStore = {
    ...currentStore,
    mealDate,
  };
};

export const getNutritionScanResult = (): ScanStore => {
  return currentStore;
};

export const clearNutritionScanResult = () => {
  currentStore = {
    analysis: null,
    imageUri: null,
    mealDate: null,
    editingMealLogId: null,
    initialMealType: null,
    initialNote: null,
  };
};
