import { SharedHeader } from "@/components/common/shared-header";
import { normalizeSearch } from "@/components/common/muscle-map";
import { nutritionApi } from "@/services/nutrition-api";
import { router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202628",
  soft: "#272E30",
  line: "#2A3133",
  text: "#F0F2EF",
  muted: "#A6B0A9",
  green: "#8CFF2E",
  orange: "#FF6D35",
  protein: "#FF5252",
  carb: "#FFB300",
  fat: "#00BCD4",
};

interface IngredientRecord {
  ingredientId: number;
  code: string;
  nameVi: string;
  nameEn?: string;
  category: string;
  kcalPerGram: number;
  proteinPerGram: number;
  carbPerGram: number;
  fatPerGram: number;
  servingSizeGrams: number;
}

const CATEGORIES = [
  { id: "ALL", label: "Tất cả" },
  { id: "PROTEIN", label: "Đạm (Protein)" },
  { id: "CARB", label: "Tinh bột (Carb)" },
  { id: "VEG", label: "Rau củ" },
  { id: "FRUIT", label: "Trái cây" },
  { id: "FAT", label: "Chất béo" },
  { id: "DAIRY", label: "Sữa" },
  { id: "BEVERAGE", label: "Đồ uống" },
  { id: "OTHER", label: "Khác" },
];

const CATEGORY_LABELS: Record<string, { label: string; color: string; bg: string }> = {
  PROTEIN: { label: "Đạm", color: "#FF5252", bg: "rgba(255, 82, 82, 0.14)" },
  CARB: { label: "Tinh bột", color: "#FFB300", bg: "rgba(255, 179, 0, 0.14)" },
  FAT: { label: "Chất béo", color: "#00BCD4", bg: "rgba(0, 188, 212, 0.14)" },
  VEG: { label: "Rau củ", color: "#4CAF50", bg: "rgba(76, 175, 80, 0.14)" },
  FRUIT: { label: "Trái cây", color: "#FF8A65", bg: "rgba(255, 138, 101, 0.14)" },
  DAIRY: { label: "Sữa", color: "#90CAF9", bg: "rgba(144, 202, 249, 0.14)" },
  BEVERAGE: { label: "Đồ uống", color: "#CE93D8", bg: "rgba(206, 147, 216, 0.14)" },
  OTHER: { label: "Khác", color: "#B0B8B3", bg: "rgba(176, 184, 179, 0.14)" },
};

export default function IngredientsLibraryScreen() {
  const [keyword, setKeyword] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [unitMode, setUnitMode] = useState<"100G" | "SERVING">("100G");
  const [items, setItems] = useState<IngredientRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadIngredients = useCallback(async (category: string) => {
    setError(null);
    try {
      const data = await nutritionApi.searchIngredients(
        "",
        category === "ALL" ? undefined : category
      );
      setItems(Array.isArray(data) ? data : []);
    } catch (err: any) {
      setError(err?.message || "Không thể tải danh sách nguyên liệu.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    nutritionApi
      .searchIngredients("", selectedCategory === "ALL" ? undefined : selectedCategory)
      .then((data) => {
        if (!cancelled) {
          setItems(Array.isArray(data) ? data : []);
          setError(null);
        }
      })
      .catch((err: any) => {
        if (!cancelled) {
          setError(err?.message || "Không thể tải danh sách nguyên liệu.");
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
          setRefreshing(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedCategory]);

  const filteredItems = useMemo(() => {
    const q = normalizeSearch(keyword.trim());
    if (!q) return items;
    return items.filter((it) =>
      normalizeSearch(`${it.nameVi} ${it.nameEn || ""} ${it.code}`).includes(q)
    );
  }, [items, keyword]);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadIngredients(selectedCategory);
            }}
            tintColor={colors.green}
          />
        }
      >
        <SharedHeader
          title="Nguyên Liệu & Calo"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/library" as any))}
          onAvatarPress={() => router.replace("/profile")}
        />

        <Text style={styles.eyebrow}>BẢNG TRA CỨU DINH DƯỠNG</Text>
        <Text style={styles.heading}>Nguyên liệu &amp; Lượng calo</Text>
        <Text style={styles.intro}>
          Tra cứu nhanh lượng Calo và các nhóm chất đa lượng (Protein, Carb, Fat) của từng nguyên liệu.
        </Text>

        {/* Thanh tìm kiếm */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            value={keyword}
            onChangeText={setKeyword}
            placeholder="Tìm nguyên liệu: ức gà, cơm, trứng, chuối..."
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
          />
          {keyword.length > 0 && (
            <Pressable onPress={() => setKeyword("")} hitSlop={8}>
              <Text style={styles.clearText}>✕</Text>
            </Pressable>
          )}
        </View>

        {/* Bộ chọn đơn vị quy đổi */}
        <View style={styles.unitToggleRow}>
          <Text style={styles.unitLabel}>Hiển thị theo:</Text>
          <View style={styles.unitPills}>
            <Pressable
              style={[styles.unitBtn, unitMode === "100G" && styles.unitBtnActive]}
              onPress={() => setUnitMode("100G")}
            >
              <Text style={[styles.unitBtnText, unitMode === "100G" && styles.unitBtnTextActive]}>
                100g chuẩn
              </Text>
            </Pressable>
            <Pressable
              style={[styles.unitBtn, unitMode === "SERVING" && styles.unitBtnActive]}
              onPress={() => setUnitMode("SERVING")}
            >
              <Text style={[styles.unitBtnText, unitMode === "SERVING" && styles.unitBtnTextActive]}>
                1 khẩu phần mẫu
              </Text>
            </Pressable>
          </View>
        </View>

        {/* Lọc danh mục */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryRow}
        >
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.catPill, active && styles.catPillActive]}
                onPress={() => {
                  if (selectedCategory === cat.id) return;
                  setLoading(true);
                  setSelectedCategory(cat.id);
                }}
              >
                <Text style={[styles.catText, active && styles.catTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.countHeader}>
          <Text style={styles.countTitle}>DANH SÁCH NGUYÊN LIỆU</Text>
          <Text style={styles.countBadge}>{filteredItems.length} mục</Text>
        </View>

        {loading ? (
          <View style={styles.stateBox}>
            <ActivityIndicator size="large" color={colors.green} />
            <Text style={styles.stateText}>Đang tải dữ liệu nguyên liệu...</Text>
          </View>
        ) : error ? (
          <View style={styles.stateBox}>
            <Text style={styles.errorText}>{error}</Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => {
                setLoading(true);
                void loadIngredients(selectedCategory);
              }}
            >
              <Text style={styles.retryText}>Thử lại</Text>
            </Pressable>
          </View>
        ) : filteredItems.length === 0 ? (
          <View style={styles.stateBox}>
            <Text style={styles.stateText}>Không tìm thấy nguyên liệu phù hợp.</Text>
          </View>
        ) : (
          <View style={styles.list}>
            {filteredItems.map((item) => {
              const grams =
                unitMode === "100G" ? 100 : Number(item.servingSizeGrams) || 100;
              const kcal = Math.round(Number(item.kcalPerGram || 0) * grams);
              const protein = (Number(item.proteinPerGram || 0) * grams).toFixed(1);
              const carb = (Number(item.carbPerGram || 0) * grams).toFixed(1);
              const fat = (Number(item.fatPerGram || 0) * grams).toFixed(1);
              const catInfo = CATEGORY_LABELS[item.category] || CATEGORY_LABELS.OTHER;

              return (
                <View key={item.ingredientId} style={styles.card}>
                  <View style={styles.cardTop}>
                    <View style={{ flex: 1, marginRight: 10 }}>
                      <Text style={styles.itemName}>{item.nameVi}</Text>
                      {!!item.nameEn && (
                        <Text style={styles.itemNameEn}>{item.nameEn}</Text>
                      )}
                    </View>
                    <View style={[styles.catTag, { backgroundColor: catInfo.bg }]}>
                      <Text style={[styles.catTagText, { color: catInfo.color }]}>
                        {catInfo.label}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.cardBottom}>
                    <View style={styles.kcalBox}>
                      <Text style={styles.kcalValue}>{kcal}</Text>
                      <Text style={styles.kcalUnit}>kcal / {grams}g</Text>
                    </View>
                    <View style={styles.macrosWrap}>
                      <View style={styles.macroPill}>
                        <Text style={[styles.macroTitle, { color: colors.protein }]}>Protein</Text>
                        <Text style={styles.macroNum}>{protein}g</Text>
                      </View>
                      <View style={styles.macroPill}>
                        <Text style={[styles.macroTitle, { color: colors.carb }]}>Carb</Text>
                        <Text style={styles.macroNum}>{carb}g</Text>
                      </View>
                      <View style={styles.macroPill}>
                        <Text style={[styles.macroTitle, { color: colors.fat }]}>Fat</Text>
                        <Text style={styles.macroNum}>{fat}g</Text>
                      </View>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 60,
  },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 4,
  },
  intro: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 5,
    marginBottom: 14,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    gap: 8,
  },
  searchIcon: {
    fontSize: 15,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  clearText: {
    color: colors.muted,
    fontSize: 16,
    paddingHorizontal: 4,
  },
  unitToggleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
    gap: 8,
  },
  unitLabel: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  unitPills: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.line,
  },
  unitBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  unitBtnActive: {
    backgroundColor: colors.green,
  },
  unitBtnText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  unitBtnTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  categoryRow: {
    gap: 8,
    paddingBottom: 14,
  },
  catPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  catPillActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  catText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  catTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  countHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  countTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  countBadge: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  stateBox: {
    padding: 32,
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  stateText: {
    color: colors.muted,
    fontSize: 13,
    marginTop: 10,
    textAlign: "center",
  },
  errorText: {
    color: "#FF9C9C",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
  },
  retryBtn: {
    backgroundColor: colors.green,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  retryText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "800",
  },
  list: {
    gap: 10,
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  itemName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },
  itemNameEn: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  catTag: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
  },
  catTagText: {
    fontSize: 11,
    fontWeight: "800",
  },
  cardBottom: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 10,
    gap: 10,
  },
  kcalBox: {
    paddingRight: 10,
    borderRightWidth: 1,
    borderRightColor: colors.line,
  },
  kcalValue: {
    color: colors.orange,
    fontSize: 20,
    fontWeight: "900",
  },
  kcalUnit: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  macrosWrap: {
    flex: 1,
    flexDirection: "row",
    justifyContent: "space-around",
  },
  macroPill: {
    alignItems: "center",
  },
  macroTitle: {
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 2,
  },
  macroNum: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "800",
  },
});
