import { Profile } from "@/services/user-api";
import { CustomNutritionTargets } from "@/services/user-preferences";

export type NutritionGoalKey = "FAT_LOSS" | "MUSCLE_GAIN" | "STRENGTH" | "MAINTAIN";
export type DayType = "TRAINING" | "REST";

export interface MacroTargets {
  bmr: number;
  tdee: number;
  targetKcal: number;
  proteinGrams: number;
  carbGrams: number;
  fatGrams: number;
  goalKey: NutritionGoalKey;
  goalLabel: string;
  isEstimatedFromProfile: boolean;
  isCustomOverride?: boolean;
  dayType?: DayType;
  dayAdjustmentKcal?: number;
}

export function normalizeGoalKey(goal?: string | null): NutritionGoalKey {
  if (!goal) return "MAINTAIN";
  const upper = goal.trim().toUpperCase();
  if (upper === "FAT_LOSS" || /GI[AẢ]M\s*(M[OỠ]|C[AÂ]N)/i.test(goal)) return "FAT_LOSS";
  if (upper === "MUSCLE_GAIN" || /T[AĂ]NG\s*C[OƠ]/i.test(goal)) return "MUSCLE_GAIN";
  if (upper === "STRENGTH" || /S[UỨ]C\s*(M[AẠ]NH|B[EỀ]N)/i.test(goal)) return "STRENGTH";
  return "MAINTAIN";
}

export function activityFactorFromSessions(sessionsPerWeek?: number | null): number {
  const sessions = Number(sessionsPerWeek || 0);
  if (sessions >= 6) return 1.725;
  if (sessions >= 4) return 1.55;
  if (sessions >= 2) return 1.375;
  return 1.35;
}

export function calculateMacroTargets(params: {
  weightKg?: number | null;
  heightCm?: number | null;
  age?: number;
  gender?: "MALE" | "FEMALE" | "OTHER" | null;
  sessionsPerWeek?: number | null;
  goal?: string | null;
  activityFactor?: number;
  customTargets?: CustomNutritionTargets | null;
  dayType?: DayType;
}): MacroTargets {
  const hasBodyMetrics =
    Number(params.weightKg) > 0 && Number(params.heightCm) > 0;

  const weight = hasBodyMetrics ? Number(params.weightKg) : 68;
  const height = hasBodyMetrics ? Number(params.heightCm) : 170;
  const age = params.age && params.age > 0 ? params.age : 25;
  const genderOffset = params.gender === "FEMALE" ? -161 : 5;

  const bmr = Math.round(10 * weight + 6.25 * height - 5 * age + genderOffset);
  const factor =
    params.activityFactor ?? activityFactorFromSessions(params.sessionsPerWeek);
  const tdee = Math.round(bmr * factor);

  const goalKey = normalizeGoalKey(params.goal);
  let targetKcal = tdee;
  let goalLabel = "Duy trì thể lực";
  let proteinPerKg = 1.8;
  let fatRatio = 0.25;

  if (goalKey === "FAT_LOSS") {
    targetKcal = Math.max(1200, tdee - 400);
    goalLabel = "Giảm mỡ";
    proteinPerKg = 2.0;
    fatRatio = 0.25;
  } else if (goalKey === "MUSCLE_GAIN") {
    targetKcal = tdee + 300;
    goalLabel = "Tăng cơ";
    proteinPerKg = 2.0;
    fatRatio = 0.25;
  } else if (goalKey === "STRENGTH") {
    targetKcal = tdee + 150;
    goalLabel = "Sức mạnh & Sức bền";
    proteinPerKg = 1.9;
    fatRatio = 0.25;
  }

  let proteinGrams = Math.round(weight * proteinPerKg);
  let fatGrams = Math.round((targetKcal * fatRatio) / 9);
  let remainingKcal = Math.max(0, targetKcal - proteinGrams * 4 - fatGrams * 9);
  let carbGrams = Math.round(remainingKcal / 4);
  let isCustomOverride = false;
  let dayAdjustmentKcal = 0;

  if (params.customTargets?.enabled) {
    isCustomOverride = true;
    targetKcal = Math.max(1000, Math.round(params.customTargets.targetKcal));
    proteinGrams = Math.max(0, Math.round(params.customTargets.proteinGrams));
    carbGrams = Math.max(0, Math.round(params.customTargets.carbGrams));
    fatGrams = Math.max(0, Math.round(params.customTargets.fatGrams));
    goalLabel = "Tùy chỉnh";
  }

  if (params.dayType === "TRAINING") {
    dayAdjustmentKcal = params.customTargets?.enabled
      ? Number(params.customTargets.trainingDayBonusKcal || 0)
      : 0;
  } else if (params.dayType === "REST") {
    dayAdjustmentKcal = params.customTargets?.enabled
      ? Number(params.customTargets.restDayDeltaKcal || 0)
      : 0;
  }

  if (dayAdjustmentKcal !== 0) {
    targetKcal = Math.max(1000, Math.round(targetKcal + dayAdjustmentKcal));
    carbGrams = Math.max(0, Math.round(carbGrams + dayAdjustmentKcal / 4));
  }

  return {
    bmr,
    tdee,
    targetKcal,
    proteinGrams,
    carbGrams,
    fatGrams,
    goalKey,
    goalLabel,
    isEstimatedFromProfile: hasBodyMetrics,
    isCustomOverride,
    dayType: params.dayType,
    dayAdjustmentKcal,
  };
}

export function calculateMacroTargetsFromProfile(
  profile?: Profile | null,
  customTargets?: CustomNutritionTargets | null,
  dayType?: DayType
): MacroTargets {
  return calculateMacroTargets({
    weightKg: profile?.weight != null ? Number(profile.weight) : null,
    heightCm: profile?.height != null ? Number(profile.height) : null,
    gender: profile?.gender,
    sessionsPerWeek: profile?.sessionsPerWeek,
    goal: profile?.goal,
    customTargets,
    dayType,
  });
}
