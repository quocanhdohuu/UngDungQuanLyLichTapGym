import { router } from "expo-router";
import { DataState } from "@/components/common/data-state";
import { SharedHeader } from "@/components/common/shared-header";
import { categoriesFor, MuscleMap, muscleCategories, normalizeSearch } from "@/components/common/muscle-map";
import { useApiData } from "@/hooks/use-api-data";
import { LibraryExercise, userApi } from "@/services/user-api";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  Image,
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
  cardRaised: "#202425",
  soft: "#2A2F30",
  text: "#F0F2EF",
  muted: "#B4BCB3",
  dim: "#78817B",
  green: "#8CFF2E",
  orange: "#FF9A32",
};

function getPreviewImageUrl(exercise: LibraryExercise) {
  const imageMediaUrl = exercise.media?.find(
    (media) => (media.mediaType || "").toUpperCase() === "IMAGE",
  )?.mediaUrl;

  if (imageMediaUrl) return imageMediaUrl;

  const candidate =
    exercise.preview ||
    exercise.media?.find(
      (media) =>
        (media.mediaType || "").toUpperCase() === "VIDEO" ||
        (media.mediaType || "").toUpperCase() === "MP4" ||
        (media.mediaType || "").toUpperCase() === "VIDEO_URL",
    )?.mediaUrl;

  if (!candidate) return null;

  const normalized = candidate.trim();
  if (/\.(jpg|jpeg|png|webp|gif)(\?.*)?$/i.test(normalized)) return normalized;
  if (/^https:\/\/res\.cloudinary\.com\/[^/]+\/video\/upload\//i.test(normalized) && /\.(mp4|mov|webm)(\?.*)?$/i.test(normalized)) {
    return normalized.replace(/\.(mp4|mov|webm|m3u8|avi)(\?.*)?$/i, ".jpg");
  }

  return null;
}

function ExerciseMediaPreview({ exercise }: { exercise: LibraryExercise }) {
  const imageUrl = getPreviewImageUrl(exercise);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (imageUrl && imageUrl !== failedUrl) {
    return (
      <Image
        source={{ uri: imageUrl }}
        onError={() => setFailedUrl(imageUrl)}
        style={{ width: "100%", height: "100%" }}
      />
    );
  }

  return (
    <View style={styles.thumbnailPlaceholder}>
      <Text style={styles.thumbnailFigure}>⚒</Text>
    </View>
  );
}

function ExerciseCard({ exercise }: { exercise: LibraryExercise }) {
  const [bookmarked, setBookmarked] = useState(false);
  const levelStyle =
    exercise.difficulty === "EASY"
      ? styles.beginner
      : exercise.difficulty === "HARD"
        ? styles.advanced
        : styles.intermediate;

  return (
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: "/exercises/[id]", params: { id: exercise.exerciseId } })} style={styles.exerciseCard}>
      <View style={[styles.thumbnail, { backgroundColor: "#153B35" }]}>
        <ExerciseMediaPreview exercise={exercise} />
      </View>
      <View style={styles.exerciseCopy}>
        <View style={styles.exerciseMetaTop}>
          <Text numberOfLines={1} style={styles.category}>
            {[exercise.primaryMuscles, exercise.equipment]
              .filter(Boolean)
              .join(" • ") || "Chưa phân loại"}
          </Text>
          <Text style={[styles.level, levelStyle]}>
            {
              { EASY: "Beginner", MEDIUM: "Intermediate", HARD: "Advanced" }[
                exercise.difficulty
              ]
            }
          </Text>
        </View>
        <Text numberOfLines={1} style={styles.exerciseName}>
          {exercise.name}
        </Text>
        <Text numberOfLines={1} style={styles.description}>
          {exercise.description || "Chưa có mô tả"}
        </Text>
        <View style={styles.exerciseStats}>
          <Text style={styles.stat}>◉ {exercise.primaryMuscles || "—"}</Text>
          <Text style={styles.stat}>◷ {exercise.equipment || "—"}</Text>
        </View>
      </View>
      <Pressable
        onPress={() => setBookmarked(!bookmarked)}
        hitSlop={8}
        style={styles.bookmark}
      >
        <Text style={[styles.bookmarkIcon, bookmarked && styles.bookmarked]}>
          {bookmarked ? "▮" : "▯"}
        </Text>
      </Pressable>
    </Pressable>
  );
}

export default function ExercisesScreen() {
  const [activeFilter, setActiveFilter] = useState("Tất cả");
  const [search, setSearch] = useState("");
  const state = useApiData(userApi.library);
  const exercises = state.data || [];
  const groupsOf = (exercise: LibraryExercise): string[] => categoriesFor(exercise.primaryMuscles);
  const filters = ["Tất cả", ...muscleCategories];
  const muscleGroups = muscleCategories.map(name => ({
    name, count: exercises.filter(exercise => groupsOf(exercise).includes(name)).length,
  }));
  const visibleExercises = exercises.filter(
    (exercise) =>
      (activeFilter === "Tất cả" ||
        groupsOf(exercise).includes(activeFilter)) &&
      normalizeSearch(
        `${exercise.name} ${exercise.description || ""} ${exercise.primaryMuscles || ""} ${groupsOf(exercise).join(" ")} ${exercise.equipment || ""}`,
      ).includes(normalizeSearch(search.trim())),
  );

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={state.loading}
            onRefresh={state.refresh}
            tintColor={colors.green}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <SharedHeader
          title="Các Bài Tập"
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/library" as any))}
          onAvatarPress={() => router.replace("/profile")}
          parentHorizontalPadding={12}
          parentTopPadding={9}
        />
        <Text style={styles.eyebrow}>THƯ VIỆN ĐỘNG TÁC &amp; KỸ THUẬT</Text>
        <Text style={styles.heading}>CÁC BÀI TẬP</Text>
        <Text style={styles.intro}>
          {state.data
            ? `${exercises.length} bài tập trong thư viện`
            : "Khám phá bài tập và hướng dẫn chi tiết"}
        </Text>

        <DataState
          {...state}
          retry={state.refresh}
          empty={
            !!state.data &&
            !exercises.length &&
            "Chưa có bài tập trong thư viện"
          }
        />

        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <SymbolView
              name={{
                ios: "magnifyingglass",
                android: "search",
                web: "search",
              }}
              tintColor={colors.muted}
              size={16}
            />
            <TextInput
              placeholder="Tìm kiếm bài tập (vd: Bench, Squa..."
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />
            <Text style={styles.clear} onPress={() => setSearch("")}>
              ×
            </Text>
          </View>
          <Pressable accessibilityLabel="Xóa bộ lọc" onPress={() => { setActiveFilter("Tất cả"); setSearch(""); }} style={styles.filterButton}>
            <Text style={styles.filterIcon}>☷</Text>
            <Text style={styles.filterDot}>
              {activeFilter === "Tất cả" ? 0 : 1}
            </Text>
          </Pressable>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {filters.map((filter) => (
            <Pressable
              key={filter}
              accessibilityRole="button"
              accessibilityLabel={"Lọc nhóm cơ " + filter}
              accessibilityState={{ selected: activeFilter === filter }}
              onPress={() => setActiveFilter(filter)}
              style={[
                styles.filterPill,
                activeFilter === filter && styles.filterPillActive,
              ]}
            >
              <Text
                style={[
                  styles.filterText,
                  activeFilter === filter && styles.filterTextActive,
                ]}
              >
                {filter}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingBottom: 16 }}>
          {muscleGroups.map(({ name, count }) => <Pressable key={name} accessibilityRole="button" accessibilityLabel={"Xem " + count + " bài nhóm " + name} onPress={() => setActiveFilter(name)} style={{ backgroundColor: colors.cardRaised, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: activeFilter === name ? colors.green : "transparent" }}>
            <MuscleMap category={name} />
            <Text style={styles.sectionTitle}>{name}</Text><Text style={styles.description}>{count} bài</Text>
          </Pressable>)}
        </ScrollView>
        <View style={[styles.sectionHeader, styles.exerciseHeader]}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>DANH SÁCH BÀI TẬP</Text>
            <Text style={styles.countBadge}>
              {visibleExercises.length} bài tập
            </Text>
          </View>
          <Text style={styles.sortText}>≡ Danh sách bài tập</Text>
        </View>
        <View style={styles.exerciseList}>
          {!!exercises.length && !visibleExercises.length && (
            <Text style={styles.description}>
              Không tìm thấy bài tập phù hợp
            </Text>
          )}
          {visibleExercises.map((exercise) => (
            <ExerciseCard key={exercise.exerciseId} exercise={exercise} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 12, paddingTop: 9, paddingBottom: 104 },
  header: {
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
  },
  brandMark: {
    width: 37,
    height: 37,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  markText: { color: colors.green, fontSize: 27, fontWeight: "900" },
  brandCopy: { marginLeft: 10 },
  brand: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    marginTop: 1,
  },
  headerTools: {
    marginLeft: "auto",
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
  },
  headerSpark: { color: colors.muted, fontSize: 21 },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 17,
    backgroundColor: "#34403B",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.text, fontSize: 9, fontWeight: "800" },
  eyebrow: {
    color: colors.green,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.6,
    marginTop: 2,
  },
  heading: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "900",
    marginTop: 5,
  },
  intro: {
    color: colors.muted,
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
    marginBottom: 15,
  },
  searchRow: { flexDirection: "row", gap: 7, marginBottom: 10 },
  searchBox: {
    height: 34,
    flex: 1,
    borderRadius: 9,
    backgroundColor: colors.soft,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    paddingVertical: 0,
    fontSize: 10,
  },
  clear: { color: colors.muted, fontSize: 17 },
  filterButton: {
    width: 35,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  filterIcon: { color: colors.text, fontSize: 21 },
  filterDot: {
    position: "absolute",
    right: 4,
    top: 3,
    color: colors.orange,
    fontSize: 8,
    fontWeight: "900",
  },
  filterRow: { gap: 8, paddingBottom: 16 },
  filterPill: {
    height: 25,
    borderRadius: 14,
    backgroundColor: colors.soft,
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPillActive: { backgroundColor: colors.green },
  filterText: { color: colors.text, fontSize: 10, fontWeight: "700" },
  filterTextActive: { color: "#11180D" },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 9,
  },
  sectionTitle: {
    color: colors.muted,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  sectionAction: { color: colors.green, fontSize: 9, fontWeight: "800" },
  muscleGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
    marginBottom: 16,
  },
  muscleCard: {
    width: "31.8%",
    height: 67,
    borderRadius: 9,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  muscleIcon: { fontSize: 19, marginBottom: 2 },
  muscleName: { color: colors.text, fontSize: 10, fontWeight: "800" },
  muscleCount: { color: colors.dim, fontSize: 8, marginTop: 1 },
  exerciseHeader: { marginBottom: 8 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  countBadge: {
    color: colors.muted,
    backgroundColor: colors.soft,
    borderRadius: 8,
    paddingHorizontal: 5,
    paddingVertical: 2,
    fontSize: 8,
  },
  sortText: { color: colors.green, fontSize: 9, fontWeight: "800" },
  exerciseList: { gap: 7 },
  exerciseCard: {
    minHeight: 89,
    borderRadius: 10,
    backgroundColor: colors.card,
    padding: 7,
    flexDirection: "row",
    alignItems: "center",
  },
  thumbnail: {
    width: 70,
    height: 74,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 9,
    overflow: "hidden",
  },
  thumbnailPlaceholder: {
    flex: 1,
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#0F2E2A",
  },
  thumbnailFigure: { color: "#BFD5C5", fontSize: 28 },
  exerciseCopy: { flex: 1, minWidth: 0 },
  exerciseMetaTop: { flexDirection: "row", alignItems: "center", gap: 5 },
  category: {
    color: colors.muted,
    flexShrink: 1,
    fontSize: 7,
    fontWeight: "900",
  },
  level: {
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 2,
    fontSize: 7,
    fontWeight: "900",
  },
  beginner: { color: "#1A270F", backgroundColor: colors.green },
  intermediate: { color: "#281C0B", backgroundColor: "#F2A632" },
  advanced: { color: "#45160D", backgroundColor: "#E67C61" },
  exerciseName: {
    color: colors.text,
    fontSize: 13,
    fontWeight: "900",
    marginTop: 3,
  },
  description: { color: colors.muted, fontSize: 9, marginTop: 2 },
  exerciseStats: { flexDirection: "row", gap: 11, marginTop: 5 },
  stat: { color: colors.muted, fontSize: 8 },
  bookmark: { alignSelf: "flex-start", padding: 3, marginLeft: 4 },
  bookmarkIcon: { color: colors.muted, fontSize: 19 },
  bookmarked: { color: colors.green },
});
