import React, { useState, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  Alert,
  RefreshControl,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useFocusEffect, useRouter } from "expo-router";
import { Image } from "expo-image";
import { getAuthSession } from "@/auth-session";
import { nutritionApi, DailySummaryResponse } from "@/services/nutrition-api";
import { setNutritionScanResult, setPendingMealDate } from "@/services/nutrition-store";
import { userApi, Profile } from "@/services/user-api";
import { SharedHeader } from "@/components/common/shared-header";
import { IngredientSearchModal } from "@/components/nutrition/ingredient-search-modal";
import { calculateMacroTargetsFromProfile } from "@/utils/nutrition-targets";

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
  protein: "#FF5252",
  carb: "#FFB300",
  fat: "#00BCD4",
};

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

export function NutritionLogView({ onBack }: { onBack?: () => void }) {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [summaryData, setSummaryData] = useState<DailySummaryResponse["data"] | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [showManualModal, setShowManualModal] = useState(false);

  const loadData = useCallback(async () => {
    const session = getAuthSession();
    const profileId = session?.profileId || 1;

    try {
      const [res, prof] = await Promise.all([
        nutritionApi.getDailySummary(profileId, selectedDate),
        userApi.profile().catch(() => null),
      ]);
      setSummaryData(res.data);
      if (prof) setProfile(prof);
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

  const handleDeleteMeal = (mealLogId: number) => {
    const doDelete = async () => {
      const session = getAuthSession();
      const profileId = session?.profileId || 1;
      try {
        await nutritionApi.deleteMeal(mealLogId, profileId);
        loadData();
      } catch (err: any) {
        if (typeof window !== "undefined" && typeof window.alert === "function") {
          window.alert(err.message || "Không thể xóa bữa ăn.");
        } else {
          Alert.alert("Lỗi", err.message || "Không thể xóa bữa ăn.");
        }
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
      selectedDate
    );
    router.push({ pathname: "/nutrition/review" as any, params: { mealDate: selectedDate } });
  };

  const getMealTypeLabel = (type: string) => {
    switch (type) {
      case "BREAKFAST": return "Bữa sáng";
      case "LUNCH": return "Bữa trưa";
      case "DINNER": return "Bữa tối";
      case "SNACK": return "Bữa phụ";
      case "PRE_WORKOUT": return "Pre-workout";
      case "POST_WORKOUT": return "Post-workout";
      default: return type;
    }
  };

  const summary = summaryData?.summary || {
    totalKcal: 0,
    totalProtein: 0,
    totalCarb: 0,
    totalFat: 0,
    totalMeals: 0,
  };

  const targets = calculateMacroTargetsFromProfile(profile);
  const kcalPct = Math.min(100, Math.round((summary.totalKcal / Math.max(1, targets.targetKcal)) * 100));
  const remainingKcal = Math.round(targets.targetKcal - summary.totalKcal);
  const isToday = selectedDate === new Date().toISOString().slice(0, 10);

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
                MỤC TIÊU {targets.goalLabel.toUpperCase()} {targets.isEstimatedFromProfile ? "• THEO HỒ SƠ" : "• MẶC ĐỊNH"}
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
            onPress={() => setShowManualModal(true)}
          >
            <Text style={styles.secondaryActionPlus}>＋</Text>
            <Text style={styles.secondaryActionText}>Thêm món thủ công</Text>
          </Pressable>
        </View>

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
            <Text style={styles.quickLibText}>📘 Tính TDEE & Thực đơn ›</Text>
          </Pressable>
        </View>

        {/* Danh sách các bữa ăn */}
        <View style={styles.listHeader}>
          <Text style={styles.listTitle}>NHẬT KÝ BỮA ĂN</Text>
          <Text style={styles.listSub}>{summary.totalMeals} bữa đã lưu</Text>
        </View>

        {loading && !summaryData ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color={colors.green} />
            <Text style={styles.loadingText}>Đang tải nhật ký bữa ăn...</Text>
          </View>
        ) : summaryData?.meals && summaryData.meals.length > 0 ? (
          summaryData.meals.map((meal) => (
            <View key={meal.mealLogId} style={styles.mealCard}>
              <View style={styles.mealCardHeader}>
                <View style={styles.mealTypeBadge}>
                  <Text style={styles.mealTypeBadgeText}>{getMealTypeLabel(meal.mealType)}</Text>
                </View>
                <Text style={styles.mealKcalText}>{Math.round(meal.totalKcal)} kcal</Text>
                <Pressable
                  style={styles.mealDeleteBtn}
                  hitSlop={8}
                  onPress={() => handleDeleteMeal(meal.mealLogId)}
                >
                  <Text style={styles.mealDeleteBtnText}>✕</Text>
                </Pressable>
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

              {meal.note ? <Text style={styles.mealNote}>💬 {meal.note}</Text> : null}
            </View>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyIcon}>🥗</Text>
            <Text style={styles.emptyTitle}>Chưa có bữa ăn nào được ghi nhận</Text>
            <Text style={styles.emptySub}>
              Chụp ảnh bữa ăn để AI tự động nhận diện Calo & Macro, hoặc thêm nguyên liệu thủ công.
            </Text>
            <Pressable
              style={styles.emptyPrimaryBtn}
              onPress={() => router.push("/nutrition/camera" as any)}
            >
              <Text style={styles.emptyPrimaryBtnText}>📸 Quét bữa ăn bằng AI</Text>
            </Pressable>
          </View>
        )}
      </ScrollView>

      <IngredientSearchModal
        visible={showManualModal}
        onClose={() => setShowManualModal(false)}
        onSelect={handlePickManualIngredient}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 96,
  },
  dateSelector: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.card,
    borderRadius: 13,
    paddingVertical: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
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
  dateArrowText: {
    color: colors.green,
    fontSize: 22,
    fontWeight: "800",
    marginTop: -2,
  },
  dateCenter: {
    alignItems: "center",
  },
  dateMainText: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },
  dateSubText: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  summaryCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  summaryTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 12,
  },
  summaryEyebrow: {
    color: colors.green,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  kcalRow: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  summaryKcalValue: {
    color: colors.text,
    fontSize: 30,
    fontWeight: "900",
  },
  summaryKcalTarget: {
    color: colors.orange,
    fontSize: 15,
    fontWeight: "800",
  },
  summaryKcalLabel: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 3,
  },
  mealsCountBadge: {
    backgroundColor: colors.cardRaised,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mealsCountText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "700",
  },
  kcalTrack: {
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.soft,
    overflow: "hidden",
    marginBottom: 16,
  },
  kcalFill: {
    height: "100%",
    borderRadius: 4,
  },
  macroRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.cardRaised,
  },
  macroCol: {
    flex: 1,
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 10,
  },
  macroLabel: {
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 4,
  },
  macroVal: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    marginBottom: 6,
  },
  macroTarget: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "600",
  },
  macroTrack: {
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.soft,
    overflow: "hidden",
  },
  macroFill: {
    height: "100%",
    borderRadius: 2,
  },

  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  primaryActionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.green,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  actionBtnIcon: {
    fontSize: 16,
  },
  primaryActionText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "900",
  },
  secondaryActionBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  secondaryActionPlus: {
    color: colors.green,
    fontSize: 16,
    fontWeight: "900",
  },
  secondaryActionText: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
  },

  quickLibRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 18,
  },
  quickLibChip: {
    flex: 1,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingVertical: 9,
    paddingHorizontal: 10,
    alignItems: "center",
  },
  quickLibText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },

  listHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  listTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  listSub: {
    color: colors.muted,
    fontSize: 12,
  },
  loadingBox: {
    padding: 36,
    alignItems: "center",
  },
  loadingText: {
    color: colors.muted,
    marginTop: 10,
    fontSize: 13,
  },
  mealCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mealCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  mealTypeBadge: {
    backgroundColor: "#173215",
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#2C5923",
  },
  mealTypeBadgeText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
  },
  mealKcalText: {
    color: colors.orange,
    fontSize: 16,
    fontWeight: "900",
    marginLeft: "auto",
    marginRight: 12,
  },
  mealDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  mealDeleteBtnText: {
    color: colors.muted,
    fontSize: 13,
    fontWeight: "800",
  },
  mealImage: {
    width: "100%",
    height: 156,
    borderRadius: 12,
    marginBottom: 10,
  },
  mealMacroPills: {
    flexDirection: "row",
    gap: 14,
    marginBottom: 10,
  },
  mealMacroItem: {
    fontSize: 12,
    fontWeight: "800",
  },
  itemsList: {
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 10,
    gap: 4,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  itemBullet: {
    color: colors.green,
    fontSize: 14,
    marginRight: 6,
  },
  itemDesc: {
    color: colors.muted,
    fontSize: 13,
    flex: 1,
  },
  itemBold: {
    color: colors.text,
    fontWeight: "700",
  },
  mealNote: {
    color: colors.muted,
    fontSize: 12,
    fontStyle: "italic",
    marginTop: 8,
  },
  emptyContainer: {
    padding: 28,
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
  },
  emptyIcon: {
    fontSize: 40,
    marginBottom: 10,
  },
  emptyTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 6,
  },
  emptySub: {
    color: colors.muted,
    fontSize: 12,
    textAlign: "center",
    marginBottom: 18,
    lineHeight: 18,
  },
  emptyPrimaryBtn: {
    backgroundColor: colors.green,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 11,
  },
  emptyPrimaryBtnText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "900",
  },
});
