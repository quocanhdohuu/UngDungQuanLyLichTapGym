import { AnalyzeImageResponse } from "./nutrition-api";

interface ScanStore {
  analysis: AnalyzeImageResponse | null;
  imageUri: string | null;
  mealDate: string | null;
}

let currentStore: ScanStore = {
  analysis: null,
  imageUri: null,
  mealDate: null,
};

export const setNutritionScanResult = (
  result: AnalyzeImageResponse,
  uri: string | null = null,
  mealDate: string | null = null
) => {
  currentStore = {
    analysis: result,
    imageUri: uri,
    mealDate: mealDate || currentStore.mealDate,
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
  };
};
