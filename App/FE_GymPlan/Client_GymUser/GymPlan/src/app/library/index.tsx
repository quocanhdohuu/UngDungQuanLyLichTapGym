import { SharedHeader } from "@/components/common/shared-header";
import { useApiData } from "@/hooks/use-api-data";
import { nutritionApi } from "@/services/nutrition-api";
import { userApi } from "@/services/user-api";
import { TRAINING_NOTES } from "@/data/library-content";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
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
  blue: "#38BDF8",
  amber: "#FBBF24",
};

interface LibraryModule {
  id: string;
  title: string;
  subtitle: string;
  badge: string;
  icon: string;
  accent: string;
  iconBg: string;
  route: string;
}

export default function LibraryHubScreen() {
  const exercisesState = useApiData(userApi.library);
  const [ingredientCount, setIngredientCount] = useState<number | null>(null);

  useEffect(() => {
    nutritionApi
      .searchIngredients("")
      .then((list) => setIngredientCount(Array.isArray(list) ? list.length : 0))
      .catch(() => {});
  }, []);

  const exerciseCount = exercisesState.data?.length;

  const modules: LibraryModule[] = [
    {
      id: "exercises",
      title: "Các bài tập",
      subtitle: "Tra cứu động tác theo nhóm cơ, dụng cụ và hướng dẫn kỹ thuật chi tiết.",
      badge: exerciseCount != null ? `${exerciseCount} bài tập` : "Đầy đủ nhóm cơ",
      icon: "🏋️",
      accent: colors.green,
      iconBg: "#1A2B14",
      route: "/exercises",
    },
    {
      id: "nutrition-guide",
      title: "Dinh dưỡng",
      subtitle: "Kiến thức dinh dưỡng thể hình, tính TDEE/Macro & thực đơn gợi ý theo mục tiêu.",
      badge: "Công cụ & Thực đơn",
      icon: "🥗",
      accent: colors.orange,
      iconBg: "#2E1C14",
      route: "/library/nutrition-guide",
    },
    {
      id: "ingredients",
      title: "Danh sách nguyên liệu & Calo",
      subtitle: "Bảng tra cứu Calo, Protein, Carb, Fat theo 100g và từng khẩu phần chuẩn.",
      badge: ingredientCount != null ? `${ingredientCount} nguyên liệu` : "Tra cứu Calo",
      icon: "📋",
      accent: colors.blue,
      iconBg: "#132631",
      route: "/library/ingredients",
    },
    {
      id: "notes",
      title: "Các lưu ý cần biết",
      subtitle: "Nguyên tắc khởi động, kỹ thuật thở, phòng tránh chấn thương và phục hồi cơ.",
      badge: `${TRAINING_NOTES.length} lưu ý • Sẽ bổ sung`,
      icon: "💡",
      accent: colors.amber,
      iconBg: "#2B2413",
      route: "/library/notes",
    },
  ];

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SharedHeader
          title="Thư Viện"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onAvatarPress={() => router.replace("/profile")}
        />

        <Text style={styles.eyebrow}>KIẾN THỨC &amp; TRA CỨU TẬP LUYỆN</Text>
        <Text style={styles.heading}>Khám phá thư viện</Text>
        <Text style={styles.intro}>
          Chọn danh mục bên dưới để tra cứu bài tập, bảng calo nguyên liệu, kiến thức dinh dưỡng và các lưu ý an toàn.
        </Text>

        <View style={styles.moduleList}>
          {modules.map((item) => (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={item.title}
              style={styles.moduleCard}
              onPress={() => router.push(item.route as any)}
            >
              <View style={[styles.iconBox, { backgroundColor: item.iconBg }]}>
                <Text style={styles.iconEmoji}>{item.icon}</Text>
              </View>
              <View style={styles.moduleBody}>
                <View style={styles.moduleTop}>
                  <Text style={styles.moduleTitle}>{item.title}</Text>
                  <View style={[styles.badge, { borderColor: item.accent }]}>
                    <Text style={[styles.badgeText, { color: item.accent }]}>{item.badge}</Text>
                  </View>
                </View>
                <Text style={styles.moduleSub}>{item.subtitle}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.sectionLabel}>THAM KHẢO THÊM</Text>
        <Pressable
          style={styles.bonusCard}
          onPress={() => router.push("/templates")}
        >
          <View style={styles.bonusLeft}>
            <Text style={styles.bonusIcon}>✣</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.bonusTitle}>Thư viện lịch tập mẫu</Text>
              <Text style={styles.bonusSub}>
                Xem cấu trúc các giáo án chuẩn và áp dụng ngay vào lịch cá nhân
              </Text>
            </View>
          </View>
          <Text style={styles.bonusArrow}>Xem ›</Text>
        </Pressable>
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
    paddingBottom: 96,
  },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  heading: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "900",
    marginTop: 4,
  },
  intro: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 6,
    marginBottom: 18,
  },
  moduleList: {
    gap: 12,
    marginBottom: 24,
  },
  moduleCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 15,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 12,
  },
  iconBox: {
    width: 50,
    height: 50,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  iconEmoji: {
    fontSize: 24,
  },
  moduleBody: {
    flex: 1,
    minWidth: 0,
  },
  moduleTop: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 5,
  },
  moduleTitle: {
    color: colors.text,
    fontSize: 16,
    fontWeight: "800",
  },
  badge: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 2,
    backgroundColor: colors.cardRaised,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  moduleSub: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 17,
  },
  chevron: {
    color: colors.muted,
    fontSize: 24,
    fontWeight: "700",
    marginLeft: 2,
  },
  sectionLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  bonusCard: {
    backgroundColor: colors.cardRaised,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  bonusLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bonusIcon: {
    color: colors.green,
    fontSize: 22,
    width: 28,
    textAlign: "center",
  },
  bonusTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  bonusSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
    lineHeight: 17,
  },
  bonusArrow: {
    color: colors.green,
    fontSize: 13,
    fontWeight: "800",
  },
});
