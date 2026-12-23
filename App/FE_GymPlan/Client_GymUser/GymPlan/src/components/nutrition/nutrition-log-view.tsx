import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  Modal,
  RefreshControl,
  TextInput,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { getAuthSession } from "@/auth-session";
import {
  nutritionApi,
  DailySummaryResponse,
  MealDetail,
  RangeSummaryDay,
} from "@/services/nutrition-api";
import {
  MealSlotType,
  setNutritionScanResult,
  setPendingMealDate,
} from "@/services/nutrition-store";
import { userApi, Profile } from "@/services/user-api";
import {
  CustomNutritionTargets,
  SavedMealTemplate,
  userPreferences,
} from "@/services/user-preferences";
import { SharedHeader } from "@/components/common/shared-header";
import { IngredientSearchModal } from "@/components/nutrition/ingredient-search-modal";
import { showToast } from "@/components/common/toast";
import {
  DayType,
  calculateMacroTargetsFromProfile,
} from "@/utils/nutrition-targets";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202628",
  soft: "#272E30",
  line: "#2B3234",
  text: "#F0F2EF",
  muted: "#A6B0A9",
  dim: "#768079",
  green: "#8CFF2E",
  orange: "#FF6D35",
  blue: "#38BDF8",
  protein: "#FF5252",
  carb: "#FFB300",
  fat: "#00BCD4",
};

const MEAL_SLOTS: { id: MealSlotType; label: string; icon: string }[] = [
  { id: "BREAKFAST", label: "Bữa sáng", icon: "🌅" },
  { id: "LUNCH", label: "Bữa trưa", icon: "☀️" },
  { id: "PRE_WORKOUT", label: "Pre-workout", icon: "⚡" },
  { id: "POST_WORKOUT", label: "Post-workout", icon: "💪" },
  { id: "DINNER", label: "Bữa tối", icon: "🌙" },
  { id: "SNACK", label: "Bữa phụ", icon: "🍎" },
];

function MacroProgressRow({
  label,
  value,
  target,
  color,
}: {
  label: string;
  value: number;
  target: number;
  color: string;
}) {
  const pct = Math.min(100, Math.round((value / Math.max(1, target)) * 100));
  return (
    <View style={styles.macroCol}>
      <Text style={[styles.macroLabel, { color }]}>{label}</Text>
      <Text style={styles.macroVal}>
        {Math.round(value)}
        <Text style={styles.macroTarget}>/{target}g</Text>
      </Text>
      <View style={styles.macroTrack}>
        <View style={[styles.macroFill, { width: `${pct}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

function SevenDayChart({
  days,
  targetKcal,
  targetProtein,
  selectedDate,
  onSelectDate,
}: {
  days: RangeSummaryDay[];
  targetKcal: number;
  targetProtein: number;
  selectedDate: string;
  onSelectDate: (dt: string) => void;
}) {
  if (!days.length) return null;
  const maxVal = Math.max(targetKcal, ...days.map((d) => d.totalKcal), 500);
  const proteinHitDays = days.filter(
    (d) => d.totalProtein >= targetProtein * 0.9 && targetProtein > 0
  ).length;
  const targetLinePct = Math.min(100, Math.round((targetKcal / maxVal) * 100));

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <Text style={styles.listTitle}>TUÂN THỦ 7 NGÀY GẦN NHẤT</Text>
        <Text style={styles.chartHitBadge}>Đạt Protein: {proteinHitDays}/7 ngày</Text>
      </View>
      <View style={styles.chartArea}>
        <View style={[styles.targetLine, { bottom: `${Math.round(targetLinePct * 0.72) + 22}%` }]} />
        <View style={styles.chartBars}>
          {days.map((d) => {
            const pct = Math.round((d.totalKcal / maxVal) * 100);
            const h = d.totalKcal > 0 ? Math.max(8, Math.round((pct / 100) * 70)) : 4;
            const isOver = d.totalKcal > targetKcal * 1.05;
            const isSelected = d.date === selectedDate;
            const label = d.date.slice(8, 10) + "/" + d.date.slice(5, 7);
            return (
              <Pressable key={d.date} style={styles.chartBarCol} onPress={() => onSelectDate(d.date)}>
                <Text style={styles.chartBarVal}>
                  {d.totalKcal > 0 ? Math.round(d.totalKcal) : "—"}
                </Text>
                <View style={styles.chartBarTrack}>
                  <View
                    style={[
                      styles.chartBarFill,
                      {
                        height: h,
                        backgroundColor:
                          d.totalKcal === 0
                            ? colors.soft
                            : isOver
                              ? colors.orange
                              : colors.green,
                        opacity: isSelected ? 1 : 0.72,
                      },
                    ]}
                  />
                </View>
                <Text style={[styles.chartBarLabel, isSelected && { color: colors.green }]}>
                  {label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function NutritionLogView({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summaryData, setSummaryData] = useState<DailySummaryResponse["data"] | null>(null);
  const [rangeDays, setRangeDays] = useState<RangeSummaryDay[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [customTargets, setCustomTargets] = useState<CustomNutritionTargets | null>(null);
  const [dayType, setDayType] = useState<DayType>("REST");
  const [waterMl, setWaterMl] = useState(0);
  const [savedMeals, setSavedMeals] = useState<SavedMealTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showManualModal, setShowManualModal] = useState(false);
  const [manualSlot, setManualSlot] = useState<MealSlotType | null>(null);
  const [showQuickAdd, setShowQuickAdd] = useState(false);
  const [qaName, setQaName] = useState("");
  const [qaKcal, setQaKcal] = useState("");
  const [qaProtein, setQaProtein] = useState("");
  const [qaCarb, setQaCarb] = useState("");
  const [qaFat, setQaFat] = useState("");
  const [qaSlot, setQaSlot] = useState<MealSlotType>("LUNCH");
  const [qaBusy, setQaBusy] = useState(false);
  const [showSavedModal, setShowSavedModal] = useState(false);
  const [copyingYesterday, setCopyingYesterday] = useState(false);

  const loadData = useCallback(async () => {
    const session = getAuthSession();
    const profileId = session?.profileId || 1;
    const isTodayDate = selectedDate === new Date().toISOString().slice(0, 10);

    try {
      const [res, prof, custom, water, favorites, rangeRes, todayWkt] = await Promise.all([
        nutritionApi.getDailySummary(profileId, selectedDate),
        userApi.profile().catch(() => null),
        userPreferences.getCustomTargets(),
        userPreferences.getWaterMl(selectedDate),
        userPreferences.getSavedMeals(),
        nutritionApi.getRangeSummary(profileId, 7, selectedDate).catch(() => null),
        isTodayDate ? userApi.todayWorkout().catch(() => null) : Promise.resolve(null),
      ]);
      setSummaryData(res.data);
      if (prof) setProfile(prof);
      setCustomTargets(custom);
      setWaterMl(water);
      setSavedMeals(favorites);
      if (rangeRes?.data?.days) setRangeDays(rangeRes.data.days);
      if (isTodayDate) setDayType(todayWkt ? "TRAINING" : "REST");
      else setDayType("REST");
    } catch (err: any) {
      console.warn("Lỗi tải nhật ký dinh dưỡng:", err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [selectedDate]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const changeDate = (daysDelta: number) => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + daysDelta);
    setSelectedDate(d.toISOString().slice(0, 10));
  };

  const updateWater = async (delta: number) => {
    const next = await userPreferences.setWaterMl(selectedDate, waterMl + delta);
    setWaterMl(next);
  };

  const handleDeleteMeal = (mealLogId: number) => {
    const doDelete = async () => {
      const session = getAuthSession();
      const profileId = session?.profileId || 1;
      try {
        await nutritionApi.deleteMeal(mealLogId, profileId);
        showToast("Đã xóa bữa ăn.", "success");
        loadData();
      } catch (err: any) {
        Alert.alert("Lỗi", err.message || "Không thể xóa bữa ăn.");
      }
    };

    if (typeof window !== "undefined" && typeof window.confirm === "function") {
      if (window.confirm("Bạn có chắc chắn muốn xóa bữa ăn này khỏi nhật ký?")) {
        void doDelete();
      }
      return;
    }

    Alert.alert("Xóa bữa ăn", "Bạn có chắc chắn muốn xóa bữa ăn này khỏi nhật ký?", [
      { text: "Hủy", style: "cancel" },
      { text: "Xóa", style: "destructive", onPress: doDelete },
    ]);
  };

  const handleEditMeal = async (meal: MealDetail) => {
    if (!meal.items || meal.items.length === 0) {
      showToast("Bữa nhập nhanh không có nguyên liệu chi tiết để hiệu chỉnh.", "info");
      return;
    }
    // Tra lại đơn giá dinh dưỡng trên 1g từ danh sách nguyên liệu hiện có
    const allIngs = await nutritionApi.searchIngredients("").catch(() => []);
    const ingMap = new Map(allIngs.map((i: any) => [Number(i.ingredientId), i]));
    const predictions = meal.items.map((it) => {
      const g = Math.max(1, Number(it.userFinalGrams) || 100);
      const ing = ingMap.get(Number(it.ingredientId));
      const kcalPerG = ing ? Number(ing.kcalPerGram) : Number(it.calculatedKcal || 0) / g;
      const pPerG = ing ? Number(ing.proteinPerGram) : Number(it.calculatedProtein || 0) / g;
      const cPerG = ing ? Number(ing.carbPerGram) : Number(it.calculatedCarb || 0) / g;
      const fPerG = ing ? Number(ing.fatPerGram) : Number(it.calculatedFat || 0) / g;
      return {
        ingredientId: it.ingredientId,
        code: it.code,
        nameVi: it.nameVi,
        category: (it.category || "OTHER") as any,
        confidence: 1,
        estimatedGrams: g,
        servingSizeGrams: ing ? Number(ing.servingSizeGrams) : 100,
        kcalPerGram: kcalPerG,
        proteinPerGram: pPerG,
        carbPerGram: cPerG,
        fatPerGram: fPerG,
        calculatedKcal: Number(it.calculatedKcal || 0),
        calculatedProtein: Number(it.calculatedProtein || 0),
        calculatedCarb: Number(it.calculatedCarb || 0),
        calculatedFat: Number(it.calculatedFat || 0),
      };
    });

    setNutritionScanResult(
      {
        status: "edit",
        inferenceTimeMs: 0,
        totalDetected: predictions.length,
        summary: {
          totalKcal: Number(meal.totalKcal || 0),
          totalProtein: Number(meal.totalProtein || 0),
          totalCarb: Number(meal.totalCarb || 0),
          totalFat: Number(meal.totalFat || 0),
        },
        predictions,
      },
      meal.imageUrl || null,
      meal.mealDate || selectedDate,
      {
        editingMealLogId: meal.mealLogId,
        initialMealType: meal.mealType as MealSlotType,
        initialNote: meal.note || "",
      }
    );
    router.push({
      pathname: "/nutrition/review" as any,
      params: { mealDate: meal.mealDate || selectedDate },
    });
  };

  const handleSaveFavorite = async (meal: MealDetail) => {
    const title =
      meal.note?.trim() ||
      meal.items.map((i) => i.nameVi).slice(0, 2).join(" + ") ||
      `${getMealTypeLabel(meal.mealType)} (${Math.round(meal.totalKcal)} kcal)`;
    const next = await userPreferences.addSavedMeal({
      title,
      mealType: meal.mealType as MealSlotType,
      totalKcal: Number(meal.totalKcal || 0),
      totalProtein: Number(meal.totalProtein || 0),
      totalCarb: Number(meal.totalCarb || 0),
      totalFat: Number(meal.totalFat || 0),
      note: meal.note || null,
      items: (meal.items || []).map((it) => {
        const g = Math.max(1, Number(it.userFinalGrams) || 100);
        return {
          ingredientId: it.ingredientId,
          code: it.code,
          nameVi: it.nameVi,
          category: it.category || "OTHER",
          grams: g,
          kcalPerGram: Number(it.calculatedKcal || 0) / g,
          proteinPerGram: Number(it.calculatedProtein || 0) / g,
          carbPerGram: Number(it.calculatedCarb || 0) / g,
          fatPerGram: Number(it.calculatedFat || 0) / g,
        };
      }),
    });
    setSavedMeals(next);
    showToast(`Đã lưu "${title}" vào Bữa quen thuộc!`, "success");
  };

  const handleLogSavedMeal = async (fav: SavedMealTemplate) => {
    const session = getAuthSession();
    const profileId = session?.profileId || 1;
    try {
      const hasItems = fav.items.length > 0;
      await nutritionApi.logMeal({
        profileId,
        mealType: fav.mealType,
        mealDate: selectedDate,
        note: fav.note || fav.title,
        quickAdd: !hasItems,
        totalKcal: fav.totalKcal,
        totalProtein: fav.totalProtein,
        totalCarb: fav.totalCarb,
        totalFat: fav.totalFat,
        items: fav.items.map((it) => ({
          ingredientId: it.ingredientId,
          userFinalGrams: it.grams,
        })),
      });
      setShowSavedModal(false);
      showToast(`Đã thêm nhanh "${fav.title}"!`, "success");
      loadData();
    } catch (err: any) {
      Alert.alert("Lỗi", err.message || "Không thể thêm bữa quen.");
    }
  };

  const handleCopyYesterday = async () => {
    if (copyingYesterday) return;
    setCopyingYesterday(true);
    try {
      const session = getAuthSession();
      const profileId = session?.profileId || 1;
      const d = new Date(selectedDate);
      d.setDate(d.getDate() - 1);
      const yesterdayStr = d.toISOString().slice(0, 10);
      const yRes = await nutritionApi.getDailySummary(profileId, yesterdayStr);
      const yMeals = yRes?.data?.meals || [];
      if (!yMeals.length) {
        showToast("Hôm qua chưa có bữa ăn nào để sao chép.", "info");
        return;
      }
      for (const meal of yMeals) {
        const hasItems = Array.isArray(meal.items) && meal.items.length > 0;
        await nutritionApi.logMeal({
          profileId,
          mealType: meal.mealType as MealSlotType,
          mealDate: selectedDate,
          note: meal.note || null,
          quickAdd: !hasItems,
          totalKcal: Number(meal.totalKcal || 0),
          totalProtein: Number(meal.totalProtein || 0),
          totalCarb: Number(meal.totalCarb || 0),
          totalFat: Number(meal.totalFat || 0),
          items: hasItems
            ? meal.items.map((it) => ({
                ingredientId: it.ingredientId,
                userFinalGrams: Number(it.userFinalGrams || 100),
              }))
            : [],
        });
      }
      showToast(`Đã sao chép ${yMeals.length} bữa từ ngày ${yesterdayStr}!`, "success");
      loadData();
    } catch (err: any) {
      showToast(err.message || "Không thể sao chép bữa ăn.", "error");
    } finally {
      setCopyingYesterday(false);
    }
  };

  const handleQuickAddSubmit = async () => {
    const kcal = Number(qaKcal || 0);
    const protein = Number(qaProtein || 0);
    const carb = Number(qaCarb || 0);
    const fat = Number(qaFat || 0);
    if (kcal <= 0 && protein <= 0 && carb <= 0 && fat <= 0) {
      showToast("Vui lòng nhập lượng Kcal hoặc Macro lớn hơn 0.", "error");
      return;
    }
    setQaBusy(true);
    try {
      const session = getAuthSession();
      const profileId = session?.profileId || 1;
      await nutritionApi.logMeal({
        profileId,
        mealType: qaSlot,
        mealDate: selectedDate,
        note: qaName.trim() || "Nhập nhanh ngoài quán",
        quickAdd: true,
        totalKcal: kcal,
        totalProtein: protein,
        totalCarb: carb,
        totalFat: fat,
        items: [],
      });
      setShowQuickAdd(false);
      setQaName("");
      setQaKcal("");
      setQaProtein("");
      setQaCarb("");
      setQaFat("");
      showToast("Đã thêm nhanh bữa ăn!", "success");
      loadData();
    } catch (err: any) {
      showToast(err.message || "Không thể lưu bữa ăn nhanh.", "error");
    } finally {
      setQaBusy(false);
    }
  };

  const handlePickManualIngredient = (ingredient: any, grams: number) => {
    const kcalPerG = Number(ingredient.kcalPerGram || 0);
    const pPerG = Number(ingredient.proteinPerGram || 0);
    const cPerG = Number(ingredient.carbPerGram || 0);
    const fPerG = Number(ingredient.fatPerGram || 0);

    const calcKcal = Number((grams * kcalPerG).toFixed(1));
    const calcP = Number((grams * pPerG).toFixed(1));
    const calcC = Number((grams * cPerG).toFixed(1));
    const calcF = Number((grams * fPerG).toFixed(1));

    setNutritionScanResult(
      {
        status: "manual",
        inferenceTimeMs: 0,
        totalDetected: 1,
        summary: {
          totalKcal: calcKcal,
          totalProtein: calcP,
          totalCarb: calcC,
          totalFat: calcF,
        },
        predictions: [
          {
            ingredientId: ingredient.ingredientId,
            code: ingredient.code,
            nameVi: ingredient.nameVi,
            nameEn: ingredient.nameEn,
            category: ingredient.category,
            confidence: 1,
            estimatedGrams: grams,
            servingSizeGrams: Number(ingredient.servingSizeGrams) || 100,
            kcalPerGram: kcalPerG,
            proteinPerGram: pPerG,
            carbPerGram: cPerG,
            fatPerGram: fPerG,
            calculatedKcal: calcKcal,
            calculatedProtein: calcP,
            calculatedCarb: calcC,
            calculatedFat: calcF,
          },
        ],
      },
      null,
      selectedDate,
      { initialMealType: manualSlot }
    );
    router.push({ pathname: "/nutrition/review" as any, params: { mealDate: selectedDate } });
  };

  const getMealTypeLabel = (type: string) => {
    return MEAL_SLOTS.find((s) => s.id === type)?.label || type;
  };

  const summary = summaryData?.summary || {
    totalKcal: 0,
    totalProtein: 0,
    totalCarb: 0,
    totalFat: 0,
    totalMeals: 0,
  };

  const targets = calculateMacroTargetsFromProfile(profile, customTargets, dayType);
  const kcalPct = Math.min(100, Math.round((summary.totalKcal / Math.max(1, targets.targetKcal)) * 100));
  const remainingKcal = Math.round(targets.targetKcal - summary.totalKcal);
  const isToday = selectedDate === new Date().toISOString().slice(0, 10);
  const waterGoalMl = profile?.weight ? Math.round(Number(profile.weight) * 35) : 2500;
  const waterPct = Math.min(100, Math.round((waterMl / Math.max(1, waterGoalMl)) * 100));

  const meals = summaryData?.meals || [];

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.green} />}
      >
        <SharedHeader
          title="Dinh Dưỡng"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={onBack}
          onAvatarPress={() => router.replace("/profile")}
        />

        {/* Bộ chọn ngày */}
        <View style={styles.dateSelector}>
          <Pressable style={styles.dateArrowBtn} onPress={() => changeDate(-1)}>
            <Text style={styles.dateArrowText}>‹</Text>
          </Pressable>
          <View style={styles.dateCenter}>
            <Text style={styles.dateMainText}>{isToday ? "Hôm nay" : selectedDate}</Text>
            <Text style={styles.dateSubText}>
              {isToday ? selectedDate : "Nhật ký dinh dưỡng"}
              {isToday && targets.dayAdjustmentKcal
                ? ` • ${dayType === "TRAINING" ? "Ngày tập" : "Ngày nghỉ"} (${targets.dayAdjustmentKcal > 0 ? "+" : ""}${targets.dayAdjustmentKcal} kcal)`
                : isToday
                  ? ` • ${dayType === "TRAINING" ? "Ngày tập" : "Ngày nghỉ"}`
                  : ""}
            </Text>
          </View>
          <Pressable style={styles.dateArrowBtn} onPress={() => changeDate(1)}>
            <Text style={styles.dateArrowText}>›</Text>
          </Pressable>
        </View>

        {/* Thẻ Tổng quan Calo & Mục tiêu Macro */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryTopRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.summaryEyebrow}>
                MỤC TIÊU {targets.goalLabel.toUpperCase()}
                {targets.isCustomOverride
                  ? " • ĐÃ LƯU"
                  : targets.isEstimatedFromProfile
                    ? " • THEO HỒ SƠ"
                    : " • MẶC ĐỊNH"}
              </Text>
              <View style={styles.kcalRow}>
                <Text style={styles.summaryKcalValue}>{Math.round(summary.totalKcal)}</Text>
                <Text style={styles.summaryKcalTarget}> / {targets.targetKcal} kcal</Text>
              </View>
              <Text style={styles.summaryKcalLabel}>
                {remainingKcal >= 0
                  ? `Còn lại ${remainingKcal} kcal trong ngày`
                  : `Vượt mục tiêu ${Math.abs(remainingKcal)} kcal`}
              </Text>
            </View>
            <View style={styles.mealsCountBadge}>
              <Text style={styles.mealsCountText}>{summary.totalMeals} bữa ăn</Text>
            </View>
          </View>

          <View style={styles.kcalTrack}>
            <View
              style={[
                styles.kcalFill,
                {
                  width: `${kcalPct}%`,
                  backgroundColor: remainingKcal >= 0 ? colors.green : colors.orange,
                },
              ]}
            />
          </View>

          <View style={styles.macroRow}>
            <MacroProgressRow
              label="Protein"
              value={summary.totalProtein}
              target={targets.proteinGrams}
              color={colors.protein}
            />
            <MacroProgressRow
              label="Carb"
              value={summary.totalCarb}
              target={targets.carbGrams}
              color={colors.carb}
            />
            <MacroProgressRow
              label="Fat"
              value={summary.totalFat}
              target={targets.fatGrams}
              color={colors.fat}
            />
          </View>
        </View>

        {/* Water Tracker */}
        <View style={styles.waterCard}>
          <View style={styles.waterTop}>
            <View>
              <Text style={styles.waterTitle}>💧 Lượng nước hôm nay</Text>
              <Text style={styles.waterSub}>
                <Text style={{ color: colors.blue, fontWeight: "900" }}>{waterMl}ml</Text> / {waterGoalMl}ml ({waterPct}%)
              </Text>
            </View>
            <View style={styles.waterBtns}>
              <Pressable style={styles.waterBtnGhost} onPress={() => void updateWater(-250)}>
                <Text style={styles.waterBtnGhostText}>-250</Text>
              </Pressable>
              <Pressable style={styles.waterBtn} onPress={() => void updateWater(250)}>
                <Text style={styles.waterBtnText}>+250ml</Text>
              </Pressable>
              <Pressable style={styles.waterBtn} onPress={() => void updateWater(500)}>
                <Text style={styles.waterBtnText}>+500ml</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.waterTrack}>
            <View style={[styles.waterFill, { width: `${waterPct}%` }]} />
          </View>
        </View>

        {/* 2 Nút hành động chính */}
        <View style={styles.actionRow}>
          <Pressable
            style={styles.primaryActionBtn}
            onPress={() => {
              setPendingMealDate(selectedDate);
              router.push({ pathname: "/nutrition/camera" as any, params: { mealDate: selectedDate } });
            }}
          >
            <Text style={styles.actionBtnIcon}>📸</Text>
            <Text style={styles.primaryActionText}>Quét bữa ăn AI</Text>
          </Pressable>
          <Pressable
            style={styles.secondaryActionBtn}
            onPress={() => {
              setManualSlot(null);
              setShowManualModal(true);
            }}
          >
            <Text style={styles.secondaryActionPlus}>＋</Text>
            <Text style={styles.secondaryActionText}>Thêm món</Text>
          </Pressable>
        </View>

        {/* 3 Tiện ích On Diet nhanh */}
        <View style={styles.quickLibRow}>
          <Pressable style={styles.quickChip} onPress={() => setShowQuickAdd(true)}>
            <Text style={styles.quickChipText}>⚡ Nhập nhanh</Text>
          </Pressable>
          <Pressable
            style={styles.quickChip}
            onPress={() => void handleCopyYesterday()}
            disabled={copyingYesterday}
          >
            <Text style={styles.quickChipText}>
              {copyingYesterday ? "Đang chép..." : "📋 Chép hôm qua"}
            </Text>
          </Pressable>
          <Pressable style={styles.quickChip} onPress={() => setShowSavedModal(true)}>
            <Text style={styles.quickChipText}>★ Bữa quen ({savedMeals.length})</Text>
          </Pressable>
        </View>

        {/* Biểu đồ tuân thủ 7 ngày */}
        <SevenDayChart
          days={rangeDays}
          targetKcal={targets.targetKcal}
          targetProtein={targets.proteinGrams}
          selectedDate={selectedDate}
          onSelectDate={setSelectedDate}
        />

        {/* Lối tắt sang Thư viện Dinh dưỡng & Nguyên liệu */}
        <View style={styles.quickLibRow}>
          <Pressable
            style={styles.quickLibChip}
            onPress={() => router.push("/library/ingredients" as any)}
          >
            <Text style={styles.quickLibText}>🥗 Bảng Calo nguyên liệu ›</Text>
          </Pressable>
          <Pressable
            style={styles.quickLibChip}
            onPress={() => router.push("/library/nutrition-guide" as any)}
          >
            <Text style={styles.quickLibText}>📘 Chỉnh TDEE & Thực đơn ›</Text>
          </Pressable>
        </View>

        {/* Danh sách các bữa ăn gom theo khung giờ */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>NHẬT KÝ THEO BỮA</Text>
          <Text style={styles.listSub}>{summary.totalMeals} bữa đã lưu</Text>
        </View>

        {loading && !summaryData ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.green} />
            <Text style={styles.loadingText}>Đang tải nhật ký bữa ăn...</Text>
          </View>
        ) : (
          MEAL_SLOTS.map((slot) => {
            const slotMeals = meals.filter((m) => m.mealType === slot.id);
            const slotKcal = slotMeals.reduce((sum, m) => sum + Number(m.totalKcal || 0), 0);
            const slotProtein = slotMeals.reduce((sum, m) => sum + Number(m.totalProtein || 0), 0);

            return (
              <View key={slot.id} style={styles.slotCard}>
                <View style={styles.slotHeader}>
                  <View style={styles.slotTitleGroup}>
                    <Text style={styles.slotIcon}>{slot.icon}</Text>
                    <View>
                      <Text style={styles.slotTitle}>{slot.label}</Text>
                      <Text style={styles.slotSub}>
                        {slotMeals.length > 0
                          ? `${Math.round(slotKcal)} kcal • P: ${Math.round(slotProtein)}g`
                          : "Chưa ghi nhận"}
                      </Text>
                    </View>
                  </View>
                  <Pressable
                    style={styles.slotAddBtn}
                    onPress={() => {
                      setManualSlot(slot.id);
                      setShowManualModal(true);
                    }}
                  >
                    <Text style={styles.slotAddBtnText}>＋ Thêm</Text>
                  </Pressable>
                </View>

                {slotMeals.map((meal) => (
                  <View key={meal.mealLogId} style={styles.mealInnerCard}>
                    <View style={styles.mealCardHeader}>
                      <Text style={styles.mealKcalText}>{Math.round(meal.totalKcal)} kcal</Text>
                      <View style={styles.mealActions}>
                        <Pressable
                          style={styles.smallActionBtn}
                          onPress={() => void handleSaveFavorite(meal)}
                        >
                          <Text style={styles.smallActionText}>★</Text>
                        </Pressable>
                        {meal.items && meal.items.length > 0 && (
                          <Pressable
                            style={styles.smallActionBtn}
                            onPress={() => void handleEditMeal(meal)}
                          >
                            <Text style={styles.smallActionText}>Sửa</Text>
                          </Pressable>
                        )}
                        <Pressable
                          style={styles.mealDeleteBtn}
                          onPress={() => handleDeleteMeal(meal.mealLogId)}
                        >
                          <Text style={styles.mealDeleteBtnText}>✕</Text>
                        </Pressable>
                      </View>
                    </View>

                    {meal.imageUrl && (
                      <Image source={{ uri: meal.imageUrl }} style={styles.mealImage} contentFit="cover" />
                    )}

                    <View style={styles.mealMacroPills}>
                      <Text style={[styles.mealMacroItem, { color: colors.protein }]}>
                        P: {Math.round(meal.totalProtein)}g
                      </Text>
                      <Text style={[styles.mealMacroItem, { color: colors.carb }]}>
                        C: {Math.round(meal.totalCarb)}g
                      </Text>
                      <Text style={[styles.mealMacroItem, { color: colors.fat }]}>
                        F: {Math.round(meal.totalFat)}g
                      </Text>
                    </View>

                    {meal.items && meal.items.length > 0 && (
                      <View style={styles.itemsList}>
                        {meal.items.map((item, idx) => (
                          <View key={`${item.ingredientId}-${idx}`} style={styles.itemRow}>
                            <Text style={styles.itemBullet}>•</Text>
                            <Text style={styles.itemDesc}>
                              {item.nameVi}: <Text style={styles.itemBold}>{item.userFinalGrams}g</Text> ({Math.round(item.calculatedKcal)} kcal)
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}

                    {meal.note ? <Text style={styles.mealNote}>💬 {meal.note}</Text> : null}
                  </View>
                ))}
              </View>
            );
          })
        )}
      </ScrollView>

      <IngredientSearchModal
        visible={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSelect={handlePickManualIngredient}
      />

      {/* Modal Nhập nhanh Kcal / Macro */}
      <Modal
        visible={showQuickAdd}
        transparent
        animationType="fade"
        onRequestClose={() => setShowQuickAdd(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setShowQuickAdd(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>⚡ Nhập nhanh Kcal / Macro</Text>
            <Text style={styles.modalSub}>Dành cho món ăn ngoài khó cân từng nguyên liệu</Text>

            <View style={styles.slotPickerWrap}>
              {MEAL_SLOTS.map((s) => (
                <Pressable
                  key={s.id}
                  style={[styles.slotPickPill, qaSlot === s.id && styles.slotPickPillActive]}
                  onPress={() => setQaSlot(s.id)}
                >
                  <Text style={[styles.slotPickText, qaSlot === s.id && styles.slotPickTextActive]}>
                    {s.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <TextInput
              style={styles.modalInput}
              placeholder="Tên món (vd: Phở bò tái, Cơm tấm...)"
              placeholderTextColor={colors.muted}
              value={qaName}
              onChangeText={setQaName}
            />
            <View style={styles.modalGrid}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Kcal *"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={qaKcal}
                onChangeText={setQaKcal}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Protein (g)"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={qaProtein}
                onChangeText={setQaProtein}
              />
            </View>
            <View style={styles.modalGrid}>
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Carb (g)"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={qaCarb}
                onChangeText={setQaCarb}
              />
              <TextInput
                style={[styles.modalInput, { flex: 1 }]}
                placeholder="Fat (g)"
                placeholderTextColor={colors.muted}
                keyboardType="numeric"
                value={qaFat}
                onChangeText={setQaFat}
              />
            </View>

            <View style={styles.modalBtnRow}>
              <Pressable style={styles.modalCancelBtn} onPress={() => setShowQuickAdd(false)}>
                <Text style={styles.modalCancelText}>Hủy</Text>
              </Pressable>
              <Pressable
                style={[styles.modalSaveBtn, qaBusy && { opacity: 0.6 }]}
                disabled={qaBusy}
                onPress={() => void handleQuickAddSubmit()}
              >
                <Text style={styles.modalSaveText}>{qaBusy ? "Đang lưu..." : "Lưu nhanh"}</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal Bữa quen thuộc */}
      <Modal
        visible={showSavedModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowSavedModal(false)}
      >
        <View style={styles.sheetOverlay}>
          <View style={styles.sheetCard}>
            <View style={styles.sheetHeader}>
              <Text style={styles.modalTitle}>★ Bữa ăn quen thuộc</Text>
              <Pressable onPress={() => setShowSavedModal(false)} hitSlop={8}>
                <Text style={styles.mealDeleteBtnText}>✕</Text>
              </Pressable>
            </View>
            <ScrollView style={{ maxHeight: 380 }}>
              {savedMeals.length === 0 ? (
                <Text style={styles.modalSub}>
                  Chưa có bữa quen nào. Nhấn biểu tượng ★ trên một bữa ăn đã lưu để thêm vào danh sách dùng lại.
                </Text>
              ) : (
                savedMeals.map((fav) => (
                  <View key={fav.id} style={styles.favRow}>
                    <Pressable style={{ flex: 1 }} onPress={() => void handleLogSavedMeal(fav)}>
                      <Text style={styles.favTitle}>{fav.title}</Text>
                      <Text style={styles.favSub}>
                        {getMealTypeLabel(fav.mealType)} • {Math.round(fav.totalKcal)} kcal • P:{" "}
                        {Math.round(fav.totalProtein)}g C: {Math.round(fav.totalCarb)}g F:{" "}
                        {Math.round(fav.totalFat)}g
                      </Text>
                    </Pressable>
                    <Pressable
                      style={styles.favAddBtn}
                      onPress={() => void handleLogSavedMeal(fav)}
                    >
                      <Text style={styles.favAddText}>+ Thêm</Text>
                    </Pressable>
                    <Pressable
                      hitSlop={8}
                      onPress={async () => {
                        const next = await userPreferences.deleteSavedMeal(fav.id);
                        setSavedMeals(next);
                      }}
                    >
                      <Text style={styles.mealDeleteBtnText}>✕</Text>
                    </Pressable>
                  </View>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  container: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 96 },
  dateSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderRadius: 13,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  dateArrowBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  dateArrowText: { color: colors.green, fontSize: 22, fontWeight: "800", marginTop: -2 },
  dateCenter: { alignItems: "center" },
  dateMainText: { color: colors.text, fontSize: 15, fontWeight: "800" },
  dateSubText: { color: colors.muted, fontSize: 11, marginTop: 2 },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 15,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  summaryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 10,
  },
  summaryEyebrow: {
    color: colors.green,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  kcalRow: { flexDirection: "row", alignItems: "baseline" },
  summaryKcalValue: { color: colors.text, fontSize: 28, fontWeight: "900" },
  summaryKcalTarget: { color: colors.orange, fontSize: 14, fontWeight: "800" },
  summaryKcalLabel: { color: colors.muted, fontSize: 12, marginTop: 3 },
  mealsCountBadge: {
    backgroundColor: colors.cardRaised,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mealsCountText: { color: colors.text, fontSize: 12, fontWeight: "700" },
  kcalTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.soft,
    overflow: "hidden",
    marginBottom: 14,
  },
  kcalFill: { height: "100%", borderRadius: 4 },
  macroRow: {
    flexDirection: "row",
    gap: 8,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.cardRaised,
  },
  macroCol: { flex: 1, backgroundColor: colors.cardRaised, borderRadius: 10, padding: 9 },
  macroLabel: { fontSize: 11, fontWeight: "800", marginBottom: 3 },
  macroVal: { color: colors.text, fontSize: 14, fontWeight: "900", marginBottom: 5 },
  macroTarget: { color: colors.muted, fontSize: 11, fontWeight: "600" },
  macroTrack: { height: 4, borderRadius: 2, backgroundColor: colors.soft, overflow: "hidden" },
  macroFill: { height: "100%", borderRadius: 2 },

  waterCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#1D3644",
    gap: 10,
  },
  waterTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  waterTitle: { color: colors.text, fontSize: 13, fontWeight: "800" },
  waterSub: { color: colors.muted, fontSize: 12, marginTop: 2 },
  waterBtns: { flexDirection: "row", gap: 6 },
  waterBtnGhost: {
    backgroundColor: colors.cardRaised,
    paddingHorizontal: 9,
    paddingVertical: 6,
    borderRadius: 8,
  },
  waterBtnGhostText: { color: colors.muted, fontSize: 11, fontWeight: "800" },
  waterBtn: {
    backgroundColor: "rgba(56, 189, 248, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(56, 189, 248, 0.4)",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  waterBtnText: { color: colors.blue, fontSize: 11, fontWeight: "900" },
  waterTrack: { height: 5, borderRadius: 3, backgroundColor: colors.soft, overflow: "hidden" },
  waterFill: { height: "100%", backgroundColor: colors.blue, borderRadius: 3 },

  actionRow: { flexDirection: "row", gap: 10, marginBottom: 10 },
  primaryActionBtn: {
    flex: 1.2,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.green,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnIcon: { fontSize: 15 },
  primaryActionText: { color: "#0D1508", fontSize: 13, fontWeight: "900" },
  secondaryActionBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
  },
  secondaryActionPlus: { color: colors.green, fontSize: 16, fontWeight: "900" },
  secondaryActionText: { color: colors.text, fontSize: 13, fontWeight: "800" },

  quickLibRow: { flexDirection: "row", gap: 7, marginBottom: 12 },
  quickChip: {
    flex: 1,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: "center",
  },
  quickChipText: { color: colors.text, fontSize: 11, fontWeight: "800" },
  quickLibChip: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 8,
    alignItems: "center",
  },
  quickLibText: { color: colors.muted, fontSize: 11, fontWeight: "700" },

  chartCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 13,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  chartHitBadge: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "800",
  },
  chartArea: { position: "relative" },
  targetLine: {
    position: "absolute",
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 109, 53, 0.55)",
    borderStyle: "dashed",
  },
  chartBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    height: 108,
    gap: 5,
  },
  chartBarCol: { flex: 1, alignItems: "center", justifyContent: "flex-end", gap: 4 },
  chartBarVal: { color: colors.muted, fontSize: 9, fontWeight: "700" },
  chartBarTrack: {
    width: "100%",
    maxWidth: 24,
    height: 70,
    justifyContent: "flex-end",
    alignItems: "center",
  },
  chartBarFill: { width: "100%", borderRadius: 4 },
  chartBarLabel: { color: colors.muted, fontSize: 10, fontWeight: "700" },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 10,
  },
  listTitle: { color: colors.text, fontSize: 12, fontWeight: "900", letterSpacing: 0.4 },
  listSub: { color: colors.muted, fontSize: 12 },
  loadingBox: { padding: 36, alignItems: "center" },
  loadingText: { color: colors.muted, marginTop: 10, fontSize: 13 },

  slotCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 13,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 10,
  },
  slotHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  slotTitleGroup: { flexDirection: "row", alignItems: "center", gap: 10 },
  slotIcon: { fontSize: 20 },
  slotTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  slotSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  slotAddBtn: {
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: "#2C4B24",
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 8,
  },
  slotAddBtnText: { color: colors.green, fontSize: 12, fontWeight: "800" },

  mealInnerCard: {
    backgroundColor: colors.cardRaised,
    borderRadius: 11,
    padding: 11,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mealCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  mealKcalText: { color: colors.orange, fontSize: 15, fontWeight: "900" },
  mealActions: { flexDirection: "row", alignItems: "center", gap: 6 },
  smallActionBtn: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
    backgroundColor: colors.soft,
  },
  smallActionText: { color: colors.green, fontSize: 11, fontWeight: "800" },
  mealDeleteBtn: {
    width: 26,
    height: 26,
    borderRadius: 7,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  mealDeleteBtnText: { color: colors.muted, fontSize: 13, fontWeight: "800" },
  mealImage: { width: "100%", height: 144, borderRadius: 10, marginBottom: 8 },
  mealMacroPills: { flexDirection: "row", gap: 12, marginBottom: 6 },
  mealMacroItem: { fontSize: 12, fontWeight: "800" },
  itemsList: { backgroundColor: colors.card, borderRadius: 8, padding: 8, gap: 3 },
  itemRow: { flexDirection: "row", alignItems: "center" },
  itemBullet: { color: colors.green, fontSize: 13, marginRight: 6 },
  itemDesc: { color: colors.muted, fontSize: 12, flex: 1 },
  itemBold: { color: colors.text, fontWeight: "700" },
  mealNote: { color: colors.muted, fontSize: 12, fontStyle: "italic", marginTop: 6 },

  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 10,
    maxWidth: 440,
    width: "100%",
    alignSelf: "center",
  },
  modalTitle: { color: colors.text, fontSize: 17, fontWeight: "900" },
  modalSub: { color: colors.muted, fontSize: 12, lineHeight: 18 },
  slotPickerWrap: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  slotPickPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: colors.cardRaised,
  },
  slotPickPillActive: { backgroundColor: colors.green },
  slotPickText: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  slotPickTextActive: { color: "#0D1508", fontWeight: "900" },
  modalInput: {
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.text,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  modalGrid: { flexDirection: "row", gap: 10 },
  modalBtnRow: { flexDirection: "row", gap: 10, marginTop: 4 },
  modalCancelBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  modalCancelText: { color: colors.text, fontSize: 13, fontWeight: "800" },
  modalSaveBtn: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSaveText: { color: "#0D1508", fontSize: 13, fontWeight: "900" },

  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.7)",
    justifyContent: "flex-end",
  },
  sheetCard: {
    backgroundColor: colors.card,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 18,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  favRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: colors.cardRaised,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
  },
  favTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  favSub: { color: colors.muted, fontSize: 11, marginTop: 2 },
  favAddBtn: {
    backgroundColor: colors.green,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  favAddText: { color: "#0D1508", fontSize: 12, fontWeight: "900" },
});
