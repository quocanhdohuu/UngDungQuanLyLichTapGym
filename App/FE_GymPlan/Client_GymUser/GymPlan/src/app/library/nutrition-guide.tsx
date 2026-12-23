import { SharedHeader } from "@/components/common/shared-header";
import { showToast } from "@/components/common/toast";
import {
  MEAL_PLAN_SUGGESTIONS,
  NUTRITION_PRINCIPLES,
} from "@/data/library-content";
import { userApi } from "@/services/user-api";
import { userPreferences } from "@/services/user-preferences";
import {
  NutritionGoalKey,
  activityFactorFromSessions,
  calculateMacroTargets,
  normalizeGoalKey,
} from "@/utils/nutrition-targets";
import { router } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202628",
  line: "#2A3133",
  text: "#F0F2EF",
  muted: "#A6B0A9",
  green: "#8CFF2E",
  orange: "#FF6D35",
  protein: "#FF5252",
  carb: "#FFB300",
  fat: "#00BCD4",
};

const GOAL_OPTIONS: { id: NutritionGoalKey; label: string }[] = [
  { id: "FAT_LOSS", label: "Giảm mỡ" },
  { id: "MAINTAIN", label: "Duy trì" },
  { id: "MUSCLE_GAIN", label: "Tăng cơ" },
  { id: "STRENGTH", label: "Sức mạnh" },
];

const ACTIVITY_OPTIONS = [
  { label: "Ít tập (1-2b)", value: 1.35 },
  { label: "Vừa (3-4b)", value: 1.55 },
  { label: "Nhiều (5-6b)", value: 1.725 },
];

export default function NutritionGuideScreen() {
  const [weight, setWeight] = useState("68");
  const [height, setHeight] = useState("170");
  const [age, setAge] = useState("25");
  const [gender, setGender] = useState<"MALE" | "FEMALE">("MALE");
  const [goal, setGoal] = useState<NutritionGoalKey>("MUSCLE_GAIN");
  const [activityFactor, setActivityFactor] = useState<number>(1.55);
  const [selectedPlanGoal, setSelectedPlanGoal] = useState<"ALL" | NutritionGoalKey>("ALL");
  const [trainBonus, setTrainBonus] = useState("150");
  const [restDelta, setRestDelta] = useState("-150");
  const [hasSavedCustom, setHasSavedCustom] = useState(false);

  useEffect(() => {
    userPreferences
      .getCustomTargets()
      .then((saved) => {
        if (saved?.enabled) {
          setHasSavedCustom(true);
          setTrainBonus(String(saved.trainingDayBonusKcal ?? 150));
          setRestDelta(String(saved.restDayDeltaKcal ?? -150));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    userApi
      .profile()
      .then((profile) => {
        if (!profile) return;
        if (profile.weight != null) setWeight(String(profile.weight));
        if (profile.height != null) setHeight(String(profile.height));
        if (profile.gender === "FEMALE") setGender("FEMALE");
        else if (profile.gender === "MALE") setGender("MALE");
        if (profile.goal) setGoal(normalizeGoalKey(profile.goal));
        if (profile.sessionsPerWeek != null) {
          const f = activityFactorFromSessions(profile.sessionsPerWeek);
          setActivityFactor(f >= 1.7 ? 1.725 : f >= 1.5 ? 1.55 : 1.35);
        }
      })
      .catch(() => {});
  }, []);

  const targets = useMemo(() => {
    return calculateMacroTargets({
      weightKg: Number(weight) || 68,
      heightCm: Number(height) || 170,
      age: Number(age) || 25,
      gender,
      goal,
      activityFactor,
    });
  }, [weight, height, age, gender, goal, activityFactor]);

  const visiblePlans = useMemo(() => {
    if (selectedPlanGoal === "ALL") return MEAL_PLAN_SUGGESTIONS;
    return MEAL_PLAN_SUGGESTIONS.filter((p) => p.goal === selectedPlanGoal);
  }, [selectedPlanGoal]);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SharedHeader
          title="Kiến Thức Dinh Dưỡng"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/library" as any))}
          onAvatarPress={() => router.replace("/profile")}
        />

        <Text style={styles.eyebrow}>TÍNH TDEE • MACRO • THỰC ĐƠN MẪU</Text>
        <Text style={styles.heading}>Dinh dưỡng khoa học</Text>
        <Text style={styles.intro}>
          Ước lượng mức năng lượng tiêu thụ (TDEE), phân bổ Macro theo mục tiêu và tham khảo thực đơn gợi ý.
        </Text>

        {/* Công cụ tính TDEE & Macro */}
        <View style={styles.calcCard}>
          <Text style={styles.cardHeaderTitle}>⚡ Tính nhanh TDEE &amp; Macro</Text>

          <View style={styles.inputGrid}>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Cân nặng (kg)</Text>
              <TextInput
                keyboardType="decimal-pad"
                value={weight}
                onChangeText={setWeight}
                style={styles.input}
                placeholder="68"
                placeholderTextColor={colors.muted}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Chiều cao (cm)</Text>
              <TextInput
                keyboardType="decimal-pad"
                value={height}
                onChangeText={setHeight}
                style={styles.input}
                placeholder="170"
                placeholderTextColor={colors.muted}
              />
            </View>
            <View style={styles.inputCol}>
              <Text style={styles.inputLabel}>Tuổi</Text>
              <TextInput
                keyboardType="numeric"
                value={age}
                onChangeText={setAge}
                style={styles.input}
                placeholder="25"
                placeholderTextColor={colors.muted}
              />
            </View>
          </View>

          <Text style={styles.subLabel}>Giới tính</Text>
          <View style={styles.pillRow}>
            {(
              [
                { id: "MALE", label: "Nam" },
                { id: "FEMALE", label: "Nữ" },
              ] as const
            ).map((item) => (
              <Pressable
                key={item.id}
                style={[styles.pill, gender === item.id && styles.pillActive]}
                onPress={() => setGender(item.id)}
              >
                <Text style={[styles.pillText, gender === item.id && styles.pillTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.subLabel}>Mức độ vận động / tuần</Text>
          <View style={styles.pillRow}>
            {ACTIVITY_OPTIONS.map((item) => (
              <Pressable
                key={item.label}
                style={[styles.pill, activityFactor === item.value && styles.pillActive]}
                onPress={() => setActivityFactor(item.value)}
              >
                <Text
                  style={[
                    styles.pillText,
                    activityFactor === item.value && styles.pillTextActive,
                  ]}
                >
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.subLabel}>Mục tiêu dinh dưỡng</Text>
          <View style={styles.pillRow}>
            {GOAL_OPTIONS.map((item) => (
              <Pressable
                key={item.id}
                style={[styles.pill, goal === item.id && styles.pillActive]}
                onPress={() => setGoal(item.id)}
              >
                <Text style={[styles.pillText, goal === item.id && styles.pillTextActive]}>
                  {item.label}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Kết quả TDEE & Macro */}
          <View style={styles.resultBox}>
            <View style={styles.resultTop}>
              <View>
                <Text style={styles.resultSmall}>BMR: {targets.bmr} kcal • TDEE: {targets.tdee} kcal</Text>
                <Text style={styles.resultTarget}>
                  Mục tiêu: <Text style={styles.resultKcal}>{targets.targetKcal} kcal/ngày</Text>
                </Text>
              </View>
            </View>
            <View style={styles.macroResultRow}>
              <View style={styles.macroResultCol}>
                <Text style={[styles.macroResultLabel, { color: colors.protein }]}>Protein</Text>
                <Text style={styles.macroResultVal}>{targets.proteinGrams}g</Text>
              </View>
              <View style={styles.macroResultCol}>
                <Text style={[styles.macroResultLabel, { color: colors.carb }]}>Carb</Text>
                <Text style={styles.macroResultVal}>{targets.carbGrams}g</Text>
              </View>
              <View style={styles.macroResultCol}>
                <Text style={[styles.macroResultLabel, { color: colors.fat }]}>Fat</Text>
                <Text style={styles.macroResultVal}>{targets.fatGrams}g</Text>
              </View>
            </View>

            <View style={styles.dayDeltaRow}>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>Ngày tập (+/- kcal)</Text>
                <TextInput
                  keyboardType="numbers-and-punctuation"
                  value={trainBonus}
                  onChangeText={setTrainBonus}
                  style={styles.input}
                  placeholder="150"
                  placeholderTextColor={colors.muted}
                />
              </View>
              <View style={styles.inputCol}>
                <Text style={styles.inputLabel}>Ngày nghỉ (+/- kcal)</Text>
                <TextInput
                  keyboardType="numbers-and-punctuation"
                  value={restDelta}
                  onChangeText={setRestDelta}
                  style={styles.input}
                  placeholder="-150"
                  placeholderTextColor={colors.muted}
                />
              </View>
            </View>

            <View style={styles.saveGoalRow}>
              <Pressable
                style={styles.saveGoalBtn}
                onPress={async () => {
                  await userPreferences.saveCustomTargets({
                    enabled: true,
                    targetKcal: targets.targetKcal,
                    proteinGrams: targets.proteinGrams,
                    carbGrams: targets.carbGrams,
                    fatGrams: targets.fatGrams,
                    trainingDayBonusKcal: Number(trainBonus) || 0,
                    restDayDeltaKcal: Number(restDelta) || 0,
                  });
                  setHasSavedCustom(true);
                  showToast("Đã lưu mục tiêu Calo & Macro vào tab Dinh dưỡng!", "success");
                }}
              >
                <Text style={styles.saveGoalBtnText}>✓ Lưu làm mục tiêu của tôi</Text>
              </Pressable>
              {hasSavedCustom && (
                <Pressable
                  style={styles.resetGoalBtn}
                  onPress={async () => {
                    await userPreferences.clearCustomTargets();
                    setHasSavedCustom(false);
                    showToast("Đã quay về mục tiêu tự động theo hồ sơ.", "info");
                  }}
                >
                  <Text style={styles.resetGoalBtnText}>Đặt lại</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>

        {/* Thực đơn gợi ý */}
        <Text style={styles.sectionTitle}>THỰC ĐƠN GỢI Ý THEO MỤC TIÊU</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
          {[
            { id: "ALL", label: "Tất cả" },
            { id: "MUSCLE_GAIN", label: "Tăng cơ" },
            { id: "FAT_LOSS", label: "Giảm mỡ" },
            { id: "MAINTAIN", label: "Duy trì" },
          ].map((f) => {
            const active = selectedPlanGoal === f.id;
            return (
              <Pressable
                key={f.id}
                style={[styles.filterChip, active && styles.filterChipActive]}
                onPress={() => setSelectedPlanGoal(f.id as any)}
              >
                <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                  {f.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.sectionStack}>
          {visiblePlans.map((plan) => (
            <View key={plan.id} style={styles.planCard}>
              <View style={styles.planTop}>
                <Text style={styles.planTitle}>{plan.title}</Text>
                <Text style={styles.planKcal}>{plan.kcalRange}</Text>
              </View>
              <Text style={styles.planSplit}>{plan.macroSplit}</Text>
              <Text style={styles.planDesc}>{plan.description}</Text>

              <View style={styles.mealList}>
                {plan.meals.map((meal) => (
                  <View key={meal.slot} style={styles.mealRow}>
                    <Text style={styles.mealSlot}>{meal.slot}</Text>
                    <Text style={styles.mealExample}>{meal.example}</Text>
                    <Text style={styles.mealFocus}>• {meal.focus}</Text>
                  </View>
                ))}
              </View>
            </View>
          ))}
        </View>

        {/* Nguyên tắc dinh dưỡng */}
        <Text style={[styles.sectionTitle, { marginTop: 22 }]}>NGUYÊN TẮC CẦN NẮM</Text>
        <View style={styles.sectionStack}>
          {NUTRITION_PRINCIPLES.map((art) => (
            <View key={art.id} style={styles.articleCard}>
              <Text style={styles.articleTag}>{art.tag}</Text>
              <Text style={styles.articleTitle}>{art.title}</Text>
              <Text style={styles.articleSummary}>{art.summary}</Text>
              <View style={styles.bulletList}>
                {art.points.map((pt, idx) => (
                  <Text key={idx} style={styles.bulletItem}>
                    • {pt}
                  </Text>
                ))}
              </View>
            </View>
          ))}
        </View>

        <View style={styles.placeholderNotice}>
          <Text style={styles.placeholderNoticeText}>
            ℹ️ Bộ thực đơn mẫu &amp; kiến thức chuyên sâu sẽ tiếp tục được bổ sung và đồng bộ từ hệ thống.
          </Text>
        </View>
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
    paddingBottom: 64,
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
    lineHeight: 19,
    marginTop: 5,
    marginBottom: 16,
  },
  calcCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 22,
  },
  cardHeaderTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
    marginBottom: 14,
  },
  inputGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 12,
  },
  inputCol: {
    flex: 1,
  },
  inputLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 5,
  },
  input: {
    height: 40,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    color: colors.text,
    paddingHorizontal: 10,
    fontSize: 14,
    fontWeight: "700",
  },
  subLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 6,
    marginBottom: 7,
  },
  pillRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 8,
  },
  pill: {
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    alignItems: "center",
  },
  pillActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  pillText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  pillTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  resultBox: {
    backgroundColor: colors.cardRaised,
    borderRadius: 12,
    padding: 14,
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#2C4223",
  },
  resultTop: {
    marginBottom: 12,
  },
  resultSmall: {
    color: colors.muted,
    fontSize: 12,
  },
  resultTarget: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginTop: 4,
  },
  resultKcal: {
    color: colors.green,
    fontSize: 18,
    fontWeight: "900",
  },
  macroResultRow: {
    flexDirection: "row",
    justifyContent: "space-around",
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.line,
  },
  macroResultCol: {
    alignItems: "center",
  },
  macroResultLabel: {
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 2,
  },
  macroResultVal: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "900",
  },
  dayDeltaRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  saveGoalRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 12,
  },
  saveGoalBtn: {
    flex: 1,
    backgroundColor: colors.green,
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  saveGoalBtnText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "900",
  },
  resetGoalBtn: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  resetGoalBtnText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
  },

  sectionTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
    marginBottom: 10,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterChipActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  filterChipText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  filterChipTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  sectionStack: {
    gap: 12,
  },
  planCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
  },
  planTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  planTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
    flex: 1,
  },
  planKcal: {
    color: colors.orange,
    fontSize: 12,
    fontWeight: "900",
  },
  planSplit: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 4,
  },
  planDesc: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
    marginBottom: 12,
  },
  mealList: {
    gap: 8,
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 11,
  },
  mealRow: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 7,
  },
  mealSlot: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "800",
  },
  mealExample: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "600",
    marginTop: 2,
  },
  mealFocus: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },

  articleCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
  },
  articleTag: {
    color: colors.orange,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  articleTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 5,
  },
  articleSummary: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
    marginBottom: 10,
  },
  bulletList: {
    gap: 5,
  },
  bulletItem: {
    color: colors.text,
    fontSize: 12,
    lineHeight: 18,
  },
  placeholderNotice: {
    marginTop: 18,
    backgroundColor: colors.cardRaised,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  placeholderNoticeText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});
