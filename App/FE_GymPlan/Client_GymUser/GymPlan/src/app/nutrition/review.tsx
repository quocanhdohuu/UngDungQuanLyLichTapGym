import React, { useState, useMemo, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  Platform,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Image } from "expo-image";
import { getAuthSession } from "@/auth-session";
import { nutritionApi, AnalyzeImageResponse } from "@/services/nutrition-api";
import { clearNutritionScanResult, getNutritionScanResult } from "@/services/nutrition-store";
import { IngredientSearchModal } from "@/components/nutrition/ingredient-search-modal";
import { showToast } from "@/components/common/toast";

interface EditableMealItem {
  ingredientId: number;
  code: string;
  nameVi: string;
  category: string;
  confidence?: number | null;
  aiEstimatedGrams?: number | null;
  userFinalGrams: number;
  kcalPerGram: number;
  proteinPerGram: number;
  carbPerGram: number;
  fatPerGram: number;
}

const MEAL_TYPES = [
  { id: "BREAKFAST", label: "Bữa sáng" },
  { id: "LUNCH", label: "Bữa trưa" },
  { id: "DINNER", label: "Bữa tối" },
  { id: "SNACK", label: "Bữa phụ" },
  { id: "PRE_WORKOUT", label: "Pre-workout" },
  { id: "POST_WORKOUT", label: "Post-workout" },
] as const;

export default function NutritionReviewScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ imageUri?: string; analysisData?: string; mealDate?: string }>();
  const scanStore = getNutritionScanResult();
  const todayStr = new Date().toISOString().slice(0, 10);
  const [mealDate, setMealDate] = useState<string>(
    () => params.mealDate || scanStore.mealDate || todayStr
  );

  // Giải mã dữ liệu ảnh và kết quả AI truyền từ Camera
  const rawImageUri = scanStore.imageUri || (params.imageUri ? decodeURIComponent(params.imageUri) : null);
  
  const parsedAnalysis: AnalyzeImageResponse | null = useMemo(() => {
    if (scanStore.analysis) return scanStore.analysis;
    if (!params.analysisData) return null;
    try {
      return JSON.parse(params.analysisData);
    } catch {}
    try {
      return JSON.parse(decodeURIComponent(params.analysisData));
    } catch {
      return null;
    }
  }, [params.analysisData, scanStore.analysis]);

  // Xác định bữa ăn mặc định theo giờ trong ngày
  const defaultMealType = useMemo(() => {
    const hour = new Date().getHours();
    if (hour >= 5 && hour < 10) return "BREAKFAST";
    if (hour >= 10 && hour < 14) return "LUNCH";
    if (hour >= 14 && hour < 17) return "SNACK";
    if (hour >= 17 && hour < 21) return "DINNER";
    return "POST_WORKOUT";
  }, []);

  const [mealType, setMealType] = useState<typeof MEAL_TYPES[number]["id"]>(
    scanStore.initialMealType || defaultMealType
  );
  const [note, setNote] = useState(scanStore.initialNote || "");
  const editingMealLogId = scanStore.editingMealLogId;
  const [isSaving, setIsSaving] = useState(false);
  const [hasSaved, setHasSaved] = useState(false);
  const [showSearchModal, setShowSearchModal] = useState(false);

  // Danh sách các nguyên liệu có thể chỉnh sửa số gram
  const [items, setItems] = useState<EditableMealItem[]>(() => {
    const source = scanStore.analysis || parsedAnalysis;
    if (!source?.predictions?.length) return [];
    return source.predictions.map((p, idx) => ({
      ingredientId: p.ingredientId || (idx + 1),
      code: p.code,
      nameVi: p.nameVi,
      category: p.category,
      confidence: p.confidence,
      aiEstimatedGrams: p.estimatedGrams,
      userFinalGrams: p.estimatedGrams || 100,
      kcalPerGram: p.kcalPerGram,
      proteinPerGram: p.proteinPerGram,
      carbPerGram: p.carbPerGram,
      fatPerGram: p.fatPerGram,
    }));
  });

  // Tự động đồng bộ items khi dữ liệu phân tích sẵn sàng (giải quyết lỗi race condition trong Expo Router)
  useEffect(() => {
    const source = scanStore.analysis || parsedAnalysis;
    if (source?.predictions?.length && items.length === 0) {
      setItems(
        source.predictions.map((p, idx) => ({
          ingredientId: p.ingredientId || (idx + 1),
          code: p.code,
          nameVi: p.nameVi,
          category: p.category,
          confidence: p.confidence,
          aiEstimatedGrams: p.estimatedGrams,
          userFinalGrams: p.estimatedGrams || 100,
          kcalPerGram: p.kcalPerGram,
          proteinPerGram: p.proteinPerGram,
          carbPerGram: p.carbPerGram,
          fatPerGram: p.fatPerGram,
        }))
      );
    }
  }, [scanStore.analysis, parsedAnalysis]);

  // Tính toán Tổng Calo & Macros Real-time mỗi khi user thay đổi gram
  const liveTotals = useMemo(() => {
    let totalKcal = 0;
    let totalP = 0;
    let totalC = 0;
    let totalF = 0;

    for (const item of items) {
      const g = item.userFinalGrams || 0;
      totalKcal += g * item.kcalPerGram;
      totalP += g * item.proteinPerGram;
      totalC += g * item.carbPerGram;
      totalF += g * item.fatPerGram;
    }

    return {
      totalKcal: Math.round(totalKcal),
      protein: Math.round(totalP * 10) / 10,
      carb: Math.round(totalC * 10) / 10,
      fat: Math.round(totalF * 10) / 10,
    };
  }, [items]);

  // Cập nhật số gram
  const updateGrams = (index: number, newGrams: number) => {
    setItems((prev) => {
      const updated = [...prev];
      const clamped = Math.max(5, Math.min(2000, newGrams));
      updated[index] = { ...updated[index], userFinalGrams: clamped };
      return updated;
    });
  };

  // Tăng giảm nhanh theo delta
  const adjustGrams = (index: number, delta: number) => {
    const current = items[index].userFinalGrams;
    updateGrams(index, current + delta);
  };

  // Xóa món
  const removeItem = (index: number) => {
    setItems((prev) => prev.filter((_, i) => i !== index));
  };

  // Thêm món mới từ Modal
  const handleAddIngredient = (ingredient: any, grams: number) => {
    setItems((prev) => [
      ...prev,
      {
        ingredientId: ingredient.ingredientId,
        code: ingredient.code,
        nameVi: ingredient.nameVi,
        category: ingredient.category,
        confidence: null, // Thêm thủ công
        aiEstimatedGrams: null,
        userFinalGrams: grams,
        kcalPerGram: Number(ingredient.kcalPerGram),
        proteinPerGram: Number(ingredient.proteinPerGram),
        carbPerGram: Number(ingredient.carbPerGram),
        fatPerGram: Number(ingredient.fatPerGram),
      },
    ]);
  };

  // Chốt và lưu bữa ăn
  const handleSaveMeal = async () => {
    if (isSaving || hasSaved) return;
    if (!items.length) {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert("Bữa ăn cần ít nhất 1 nguyên liệu để lưu.");
      } else {
        Alert.alert("Chưa có món ăn", "Bữa ăn cần ít nhất 1 nguyên liệu để lưu.");
      }
      return;
    }

    const session = getAuthSession();
    const profileId = session?.profileId || 1; // Fallback profile 1 nếu chưa đăng nhập

    setIsSaving(true);
    try {
      const payload = {
        profileId,
        mealType,
        mealDate,
        note: note.trim() || undefined,
        items: items.map((it) => ({
          ingredientId: it.ingredientId,
          aiConfidence: it.confidence,
          aiEstimatedGrams: it.aiEstimatedGrams,
          userFinalGrams: it.userFinalGrams,
        })),
      };

      if (editingMealLogId) {
        await nutritionApi.updateMeal(editingMealLogId, payload);
        clearNutritionScanResult();
        setHasSaved(true);
        setIsSaving(false);
        showToast(`Đã cập nhật bữa ăn (${liveTotals.totalKcal} kcal)!`, "success");
        router.replace("/nutrition" as any);
        return;
      }

      await nutritionApi.logMeal(payload, rawImageUri || undefined);
      clearNutritionScanResult();
      setHasSaved(true);
      setIsSaving(false);
      showToast(`Đã lưu bữa ăn (${liveTotals.totalKcal} kcal) ngày ${mealDate}.`, "success");

      if (Platform.OS === "web") {
        router.replace("/nutrition" as any);
        return;
      }

      Alert.alert(
        "🎉 Lưu bữa ăn thành công!",
        `Đã nạp ${liveTotals.totalKcal} kcal vào nhật ký hôm nay.`,
        [
          {
            text: "Xem nhật ký",
            onPress: () => router.replace("/nutrition" as any),
          },
          {
            text: "Về Tập luyện",
            onPress: () => router.replace("/home"),
          },
        ]
      );
    } catch (error: any) {
      setIsSaving(false);
      const errMsg = error.message || "Không thể lưu nhật ký bữa ăn.";
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.alert(`Lỗi lưu bữa ăn: ${errMsg}`);
      } else {
        Alert.alert("Lỗi lưu bữa ăn", errMsg);
      }
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header điều hướng */}
        <View style={styles.navBar}>
          <TouchableOpacity style={styles.navBtn} onPress={() => router.back()}>
            <Text style={styles.navBtnText}>{rawImageUri ? "← Chụp lại" : "← Quay lại"}</Text>
          </TouchableOpacity>
          <Text style={styles.navTitle}>
            {editingMealLogId ? "Sửa bữa ăn" : "Hiệu chỉnh khẩu phần"}
          </Text>
          <View style={{ width: 60 }} />
        </View>

        {/* Thumbnail ảnh và Chọn loại bữa ăn */}
        <View style={styles.topCard}>
          {rawImageUri && (
            <Image source={{ uri: rawImageUri }} style={styles.mealThumb} contentFit="cover" />
          )}
          <View style={styles.topCardInfo}>
            <View style={styles.dateBadgeRow}>
              <Text style={styles.topCardTitle}>Loại bữa ăn</Text>
              <View style={styles.dateChipRow}>
                <TouchableOpacity
                  style={styles.dateChipBtn}
                  onPress={() => {
                    const d = new Date(mealDate);
                    d.setDate(d.getDate() - 1);
                    setMealDate(d.toISOString().slice(0, 10));
                  }}
                >
                  <Text style={styles.dateChipArrow}>‹</Text>
                </TouchableOpacity>
                <Text style={styles.dateChipText}>
                  {mealDate === todayStr ? "Hôm nay" : mealDate}
                </Text>
                <TouchableOpacity
                  style={styles.dateChipBtn}
                  onPress={() => {
                    const d = new Date(mealDate);
                    d.setDate(d.getDate() + 1);
                    setMealDate(d.toISOString().slice(0, 10));
                  }}
                >
                  <Text style={styles.dateChipArrow}>›</Text>
                </TouchableOpacity>
              </View>
            </View>
            <View style={styles.mealTypeRow}>
              {MEAL_TYPES.map((type) => {
                const isSelected = mealType === type.id;
                return (
                  <TouchableOpacity
                    key={type.id}
                    style={[styles.typePill, isSelected && styles.typePillActive]}
                    onPress={() => setMealType(type.id)}
                  >
                    <Text style={[styles.typeText, isSelected && styles.typeTextActive]}>
                      {type.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        </View>

        {/* Thanh tổng quan Calo & Macros Real-time (Dynamic Macro Bar) */}
        <View style={styles.macroBanner}>
          <View style={styles.calorieBox}>
            <Text style={styles.calorieValue}>{liveTotals.totalKcal}</Text>
            <Text style={styles.calorieUnit}>Tổng Kcal</Text>
          </View>
          <View style={styles.macroPillsRow}>
            <View style={styles.macroPill}>
              <Text style={[styles.macroPillLabel, { color: "#FF5252" }]}>Protein</Text>
              <Text style={styles.macroPillValue}>{liveTotals.protein}g</Text>
            </View>
            <View style={styles.macroPill}>
              <Text style={[styles.macroPillLabel, { color: "#FFB300" }]}>Carb</Text>
              <Text style={styles.macroPillValue}>{liveTotals.carb}g</Text>
            </View>
            <View style={styles.macroPill}>
              <Text style={[styles.macroPillLabel, { color: "#00BCD4" }]}>Fat</Text>
              <Text style={styles.macroPillValue}>{liveTotals.fat}g</Text>
            </View>
          </View>
        </View>

        {/* Danh sách thành phần chi tiết */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>
            Thành phần món ăn ({items.length})
          </Text>
          <TouchableOpacity
            style={styles.addBtn}
            onPress={() => setShowSearchModal(true)}
          >
            <Text style={styles.addBtnText}>+ Thêm món</Text>
          </TouchableOpacity>
        </View>

        {items.length === 0 && (
          <View style={styles.emptyItemsCard}>
            <Text style={styles.emptyItemsTitle}>Chưa có thành phần nào trong bữa ăn</Text>
            <Text style={styles.emptyItemsSub}>
              Thêm ít nhất 1 nguyên liệu để tính toán Calo và Macro.
            </Text>
            <TouchableOpacity
              style={styles.emptyAddBtn}
              onPress={() => setShowSearchModal(true)}
            >
              <Text style={styles.emptyAddBtnText}>＋ Thêm món / Nguyên liệu</Text>
            </TouchableOpacity>
          </View>
        )}

        {items.map((item, index) => {
          const itemKcal = Math.round(item.userFinalGrams * item.kcalPerGram);
          const itemP = (item.userFinalGrams * item.proteinPerGram).toFixed(1);
          const itemC = (item.userFinalGrams * item.carbPerGram).toFixed(1);
          const itemF = (item.userFinalGrams * item.fatPerGram).toFixed(1);

          return (
            <View key={`${item.code}-${index}`} style={styles.itemCard}>
              <View style={styles.itemTopRow}>
                <View style={{ flex: 1, marginRight: 8 }}>
                  <Text style={styles.itemName}>{item.nameVi}</Text>
                  <Text style={styles.itemMacroSub}>
                    {itemKcal} kcal • P: {itemP}g | C: {itemC}g | F: {itemF}g
                  </Text>
                </View>
                {item.confidence && (
                  <View style={styles.aiConfidenceBadge}>
                    <Text style={styles.aiConfidenceText}>
                      AI: {Math.round(item.confidence * 100)}%
                    </Text>
                  </View>
                )}
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => removeItem(index)}
                >
                  <Text style={styles.deleteBtnText}>✕</Text>
                </TouchableOpacity>
              </View>

              {/* Bộ điều khiển tăng giảm Gram */}
              <View style={styles.gramsControlRow}>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => adjustGrams(index, -50)}
                >
                  <Text style={styles.stepBtnText}>-50</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => adjustGrams(index, -10)}
                >
                  <Text style={styles.stepBtnText}>-10</Text>
                </TouchableOpacity>

                <View style={styles.gramInputBox}>
                  <TextInput
                    style={styles.gramInput}
                    keyboardType="numeric"
                    value={String(item.userFinalGrams)}
                    onChangeText={(val) => {
                      const num = parseInt(val, 10);
                      updateGrams(index, isNaN(num) ? 0 : num);
                    }}
                  />
                  <Text style={styles.gramUnitText}>g</Text>
                </View>

                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => adjustGrams(index, 10)}
                >
                  <Text style={styles.stepBtnText}>+10</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.stepBtn}
                  onPress={() => adjustGrams(index, 50)}
                >
                  <Text style={styles.stepBtnText}>+50</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        })}

        {/* Ô nhập ghi chú */}
        <View style={styles.noteBox}>
          <Text style={styles.noteLabel}>Ghi chú bữa ăn (tùy chọn):</Text>
          <TextInput
            style={styles.noteInput}
            placeholder="Ví dụ: Ăn sau buổi tập ngực, uống kèm 1 cốc whey..."
            placeholderTextColor="#777"
            value={note}
            onChangeText={setNote}
          />
        </View>

        <View style={{ height: 90 }} />
      </ScrollView>

      {/* Nút Chốt & Lưu cố định phía dưới màn hình */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={[styles.saveButton, (isSaving || hasSaved) && styles.buttonDisabled]}
          onPress={handleSaveMeal}
          disabled={isSaving || hasSaved}
        >
          {isSaving ? (
            <ActivityIndicator color="#0D1508" />
          ) : (
            <Text style={styles.saveButtonText}>
              {hasSaved
                ? "✓ Đã lưu vào nhật ký"
                : editingMealLogId
                  ? `✓ Cập nhật bữa ăn (${liveTotals.totalKcal} kcal)`
                  : `✓ Chốt & Lưu bữa ăn (${liveTotals.totalKcal} kcal)`}
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Modal tìm kiếm thêm nguyên liệu */}
      <IngredientSearchModal
        visible={showSearchModal}
        onClose={() => setShowSearchModal(false)}
        onSelect={handleAddIngredient}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#0D1112",
  },
  container: {
    paddingHorizontal: 16,
    paddingTop: Platform.OS === "ios" ? 54 : 32,
    paddingBottom: 24,
  },
  navBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 16,
  },
  navBtn: {
    backgroundColor: "#1B1F20",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  navBtnText: {
    color: "#E0E0E0",
    fontSize: 14,
    fontWeight: "600",
  },
  navTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "700",
  },
  topCard: {
    backgroundColor: "#1B1F20",
    borderRadius: 16,
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#2A3133",
  },
  mealThumb: {
    width: 74,
    height: 74,
    borderRadius: 12,
    marginRight: 12,
  },
  topCardInfo: {
    flex: 1,
  },
  dateBadgeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    gap: 8,
  },
  dateChipRow: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#242A2C",
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 3,
    gap: 6,
  },
  dateChipBtn: {
    paddingHorizontal: 4,
  },
  dateChipArrow: {
    color: "#8CFF2E",
    fontSize: 15,
    fontWeight: "900",
  },
  dateChipText: {
    color: "#F0F2EF",
    fontSize: 11,
    fontWeight: "800",
  },
  topCardTitle: {
    color: "#A0A0A0",
    fontSize: 12,
    fontWeight: "600",
    textTransform: "uppercase",
  },
  mealTypeRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
  },
  typePill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#2C2C2E",
  },
  typePillActive: {
    backgroundColor: "#8CFF2E",
  },
  typeText: {
    color: "#AAAAAA",
    fontSize: 12,
    fontWeight: "600",
  },
  typeTextActive: {
    color: "#0D1508",
    fontWeight: "800",
  },
  macroBanner: {
    backgroundColor: "#171C1E",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "#2A3133",
  },
  calorieBox: {
    alignItems: "center",
    paddingRight: 16,
    borderRightWidth: 1,
    borderRightColor: "#333",
  },
  calorieValue: {
    color: "#FF6D35",
    fontSize: 28,
    fontWeight: "800",
  },
  calorieUnit: {
    color: "#888888",
    fontSize: 12,
    marginTop: 2,
    fontWeight: "500",
  },
  macroPillsRow: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
    paddingLeft: 8,
  },
  macroPill: {
    alignItems: "center",
  },
  macroPillLabel: {
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 4,
  },
  macroPillValue: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  addBtn: {
    backgroundColor: "rgba(140, 255, 46, 0.14)",
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(140, 255, 46, 0.4)",
  },
  addBtnText: {
    color: "#8CFF2E",
    fontSize: 13,
    fontWeight: "800",
  },
  emptyItemsCard: {
    backgroundColor: "#1B1F20",
    borderRadius: 14,
    padding: 20,
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2A3133",
    marginBottom: 14,
  },
  emptyItemsTitle: {
    color: "#F0F2EF",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 4,
  },
  emptyItemsSub: {
    color: "#9EA7AA",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 14,
  },
  emptyAddBtn: {
    backgroundColor: "#8CFF2E",
    borderRadius: 11,
    paddingVertical: 11,
    paddingHorizontal: 18,
  },
  emptyAddBtnText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "900",
  },
  itemCard: {
    backgroundColor: "#1B1F20",
    borderRadius: 14,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: "#2A3133",
  },
  itemTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  itemName: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },
  itemMacroSub: {
    color: "#9E9E9E",
    fontSize: 12,
    marginTop: 3,
  },
  aiConfidenceBadge: {
    backgroundColor: "#2C2C2E",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    marginRight: 8,
  },
  aiConfidenceText: {
    color: "#4CAF50",
    fontSize: 11,
    fontWeight: "700",
  },
  deleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#2E2E2E",
    justifyContent: "center",
    alignItems: "center",
  },
  deleteBtnText: {
    color: "#AAA",
    fontSize: 14,
    fontWeight: "bold",
  },
  gramsControlRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: "#161616",
    borderRadius: 10,
    padding: 6,
  },
  stepBtn: {
    backgroundColor: "#262626",
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 6,
  },
  stepBtnText: {
    color: "#E0E0E0",
    fontSize: 12,
    fontWeight: "700",
  },
  gramInputBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#202020",
    borderRadius: 6,
    paddingHorizontal: 8,
    height: 34,
  },
  gramInput: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
    width: 48,
    textAlign: "center",
    padding: 0,
  },
  gramUnitText: {
    color: "#888",
    fontSize: 13,
    marginLeft: 3,
  },
  noteBox: {
    marginTop: 8,
    backgroundColor: "#1B1F20",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#2A3133",
  },
  noteLabel: {
    color: "#888",
    fontSize: 12,
    marginBottom: 6,
  },
  noteInput: {
    color: "#FFF",
    fontSize: 14,
  },
  bottomBar: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: "#101416",
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === "ios" ? 34 : 16,
    borderTopWidth: 1,
    borderTopColor: "#2A3133",
  },
  saveButton: {
    backgroundColor: "#8CFF2E",
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  saveButtonText: {
    color: "#0D1508",
    fontSize: 16,
    fontWeight: "900",
  },
  buttonDisabled: {
    opacity: 0.6,
  },
});
