import AsyncStorage from "@react-native-async-storage/async-storage";
import { router } from "expo-router";
import { AppIcon } from "@/components/common/app-icon";
import { DataState } from "@/components/common/data-state";
import { SharedHeader } from "@/components/common/shared-header";
import { categoriesFor, MuscleMap, muscleCategories, normalizeSearch } from "@/components/common/muscle-map";
import { useApiData } from "@/hooks/use-api-data";
import { LibraryExercise, userApi } from "@/services/user-api";
import { useEffect, useState } from "react";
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

const BOOKMARKS_KEY = "@gymplan/bookmarked_exercises";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202425",
  soft: "#2A2F30",
  line: "#2E3436",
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
      <AppIcon name="dumbbell" size={26} color="#BFD5C5" />
    </View>
  );
}

function ExerciseCard({
  exercise,
  bookmarked,
  onToggleBookmark,
}: {
  exercise: LibraryExercise;
  bookmarked: boolean;
  onToggleBookmark: () => void;
}) {
  const levelStyle =
    exercise.difficulty === "EASY"
      ? styles.beginner
      : exercise.difficulty === "HARD"
        ? styles.advanced
        : styles.intermediate;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push({ pathname: "/exercises/[id]", params: { id: exercise.exerciseId } })}
      style={styles.exerciseCard}
    >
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
          <Text style={styles.stat}>● {exercise.primaryMuscles || "—"}</Text>
          <Text style={styles.stat}>• {exercise.equipment || "—"}</Text>
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={bookmarked ? "Bỏ lưu bài tập" : "Lưu bài tập"}
        onPress={(e) => {
          e.stopPropagation();
          onToggleBookmark();
        }}
        hitSlop={10}
        style={styles.bookmark}
      >
        <AppIcon
          name={bookmarked ? "bookmark-filled" : "bookmark"}
          size={19}
          color={bookmarked ? colors.green : colors.muted}
        />
      </Pressable>
    </Pressable>
  );
}

export default function ExercisesScreen() {
  const [activeFilter, setActiveFilter] = useState("Tất cả");
  const [search, setSearch] = useState("");
  const [bookmarkedIds, setBookmarkedIds] = useState<number[]>([]);
  const state = useApiData(userApi.library);
  const exercises = state.data || [];

  useEffect(() => {
    AsyncStorage.getItem(BOOKMARKS_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setBookmarkedIds(parsed.filter((id) => typeof id === "number"));
        }
      })
      .catch(() => {});
  }, []);

  const toggleBookmark = (exerciseId: number) => {
    setBookmarkedIds((prev) => {
      const next = prev.includes(exerciseId)
        ? prev.filter((id) => id !== exerciseId)
        : [...prev, exerciseId];
      AsyncStorage.setItem(BOOKMARKS_KEY, JSON.stringify(next)).catch(() => {});
      return next;
    });
  };

  const groupsOf = (exercise: LibraryExercise): string[] => categoriesFor(exercise.primaryMuscles);
  const filters = ["Tất cả", "Đã lưu", ...muscleCategories];
  const muscleGroups = muscleCategories.map((name) => ({
    name,
    count: exercises.filter((exercise) => groupsOf(exercise).includes(name)).length,
  }));
  const visibleExercises = exercises.filter((exercise) => {
    const matchFilter =
      activeFilter === "Tất cả" ||
      (activeFilter === "Đã lưu"
        ? bookmarkedIds.includes(exercise.exerciseId)
        : groupsOf(exercise).includes(activeFilter));
    const matchSearch = normalizeSearch(
      `${exercise.name} ${exercise.description || ""} ${exercise.primaryMuscles || ""} ${groupsOf(exercise).join(" ")} ${exercise.equipment || ""}`,
    ).includes(normalizeSearch(search.trim()));
    return matchFilter && matchSearch;
  });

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
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/library" as any))}
          onAvatarPress={() => router.replace("/profile")}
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
            <AppIcon name="search" size={16} color={colors.muted} />
            <TextInput
              placeholder="Tìm kiếm bài tập (vd: Bench, Squat...)"
              placeholderTextColor={colors.muted}
              value={search}
              onChangeText={setSearch}
              style={styles.searchInput}
            />
            {search.length > 0 && (
              <Pressable onPress={() => setSearch("")} hitSlop={8}>
                <Text style={styles.clear}>✕</Text>
              </Pressable>
            )}
          </View>
          <Pressable
            accessibilityLabel="Xóa bộ lọc"
            onPress={() => {
              setActiveFilter("Tất cả");
              setSearch("");
            }}
            style={styles.filterButton}
          >
            <AppIcon name="filter" size={18} color={colors.text} />
            {activeFilter !== "Tất cả" && (
              <Text style={styles.filterDot}>1</Text>
            )}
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
                {filter === "Đã lưu" ? `Đã lưu (${bookmarkedIds.length})` : filter}
              </Text>
            </Pressable>
          ))}
        </ScrollView>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 10, paddingBottom: 16 }}
        >
          {muscleGroups.map(({ name, count }) => (
            <Pressable
              key={name}
              accessibilityRole="button"
              accessibilityLabel={"Xem " + count + " bài nhóm " + name}
              onPress={() => setActiveFilter(name)}
              style={{
                backgroundColor: colors.cardRaised,
                padding: 14,
                borderRadius: 12,
                borderWidth: 1,
                borderColor: activeFilter === name ? colors.green : colors.line,
              }}
            >
              <MuscleMap category={name} />
              <Text style={styles.muscleCardTitle}>{name}</Text>
              <Text style={styles.description}>{count} bài</Text>
            </Pressable>
          ))}
        </ScrollView>

        <View style={[styles.sectionHeader, styles.exerciseHeader]}>
          <View style={styles.sectionTitleRow}>
            <Text style={styles.sectionTitle}>DANH SÁCH BÀI TẬP</Text>
            <Text style={styles.countBadge}>
              {visibleExercises.length} bài tập
            </Text>
          </View>
        </View>

        <View style={styles.exerciseList}>
          {!!exercises.length && !visibleExercises.length && (
            <Text style={styles.emptyFilterText}>
              {activeFilter === "Đã lưu"
                ? "Bạn chưa lưu bài tập nào. Nhấn biểu tượng lưu ở từng bài để đánh dấu."
                : "Không tìm thấy bài tập phù hợp"}
            </Text>
          )}
          {visibleExercises.map((exercise) => (
            <ExerciseCard
              key={exercise.exerciseId}
              exercise={exercise}
              bookmarked={bookmarkedIds.includes(exercise.exerciseId)}
              onToggleBookmark={() => toggleBookmark(exercise.exerciseId)}
            />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 96 },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
    marginTop: 2,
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
    lineHeight: 18,
    marginTop: 4,
    marginBottom: 15,
  },
  searchRow: { flexDirection: "row", gap: 8, marginBottom: 12 },
  searchBox: {
    height: 42,
    flex: 1,
    borderRadius: 11,
    backgroundColor: colors.soft,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    paddingVertical: 0,
    fontSize: 13,
  },
  clear: { color: colors.muted, fontSize: 15, paddingHorizontal: 4 },
  filterButton: {
    width: 42,
    height: 42,
    borderRadius: 11,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  filterDot: {
    position: "absolute",
    right: 6,
    top: 4,
    color: colors.orange,
    fontSize: 10,
    fontWeight: "900",
  },
  filterRow: { gap: 8, paddingBottom: 14 },
  filterPill: {
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.soft,
    paddingHorizontal: 15,
    alignItems: "center",
    justifyContent: "center",
  },
  filterPillActive: { backgroundColor: colors.green },
  filterText: { color: colors.text, fontSize: 12, fontWeight: "700" },
  filterTextActive: { color: "#11180D", fontWeight: "900" },
  muscleCardTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
    marginTop: 6,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  exerciseHeader: { marginBottom: 10 },
  sectionTitleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  countBadge: {
    color: colors.muted,
    backgroundColor: colors.soft,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    fontSize: 11,
    fontWeight: "700",
  },
  exerciseList: { gap: 10 },
  emptyFilterText: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
  },
  exerciseCard: {
    minHeight: 92,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    flexDirection: "row",
    alignItems: "center",
  },
  thumbnail: {
    width: 72,
    height: 76,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 11,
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
  exerciseCopy: { flex: 1, minWidth: 0 },
  exerciseMetaTop: { flexDirection: "row", alignItems: "center", gap: 6 },
  category: {
    color: colors.muted,
    flexShrink: 1,
    fontSize: 11,
    fontWeight: "700",
  },
  level: {
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 10,
    fontWeight: "900",
  },
  beginner: { color: "#1A270F", backgroundColor: colors.green },
  intermediate: { color: "#281C0B", backgroundColor: "#F2A632" },
  advanced: { color: "#45160D", backgroundColor: "#E67C61" },
  exerciseName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "900",
    marginTop: 4,
  },
  description: { color: colors.muted, fontSize: 12, marginTop: 3 },
  exerciseStats: { flexDirection: "row", gap: 10, marginTop: 5 },
  stat: { color: colors.muted, fontSize: 11 },
  bookmark: { alignSelf: "flex-start", padding: 4, marginLeft: 4 },
});
