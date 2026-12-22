import { AppIcon } from "@/components/common/app-icon";
import { useStartWorkout } from "@/hooks/use-start-workout";
import { DataState } from "@/components/common/data-state";
import { useApiData } from "@/hooks/use-api-data";
import { WorkoutDetail, formatNumber, levelLabel, userApi } from "@/services/user-api";
import { workoutOffline } from "@/services/workout-offline";
import { SharedHeader } from "@/components/common/shared-header";
import { router, useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { nutritionApi } from "@/services/nutrition-api";
import { getAuthSession } from "@/auth-session";

const colors = {
  background: "#080A0C",
  surface: "#111618",
  surfaceRaised: "#171C1E",
  surfaceSoft: "#202628",
  line: "#2A3133",
  text: "#F5F7F8",
  muted: "#9EA7AA",
  dim: "#697477",
  green: "#8CFF2E",
  orange: "#FF6D35",
};

const isToday = (dateString?: string | null) => {
  if (!dateString) return false;
  const date = new Date(dateString);
  if (isNaN(date.getTime())) return false;
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
};

function SectionHeader({ title, action, onPress }: { title: string; action?: string; onPress?: () => void }) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onPress} hitSlop={8}>
          <Text style={styles.sectionAction}>{action}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function WorkoutBackdrop() {
  return (
    <View pointerEvents="none" style={styles.workoutBackdrop}>
      <View style={styles.weightPlateLarge} />
      <View style={styles.weightPlateSmall} />
      <View style={styles.barbell} />
      <View style={styles.backdropShade} />
    </View>
  );
}

function StatCard({
  label,
  value,
  suffix,
  children,
}: {
  label: string;
  value: string;
  suffix?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statLabelRow}>
        <Text style={styles.statLabel}>{label}</Text>
        <AppIcon name="chart" size={12} color={colors.green} />
      </View>
      <View style={styles.statValueRow}>
        <Text style={styles.statValue}>{value}</Text>
        {suffix ? <Text style={styles.statSuffix}>{suffix}</Text> : null}
      </View>
      {children}
    </View>
  );
}

function ExerciseRow({
  number,
  name,
  detail,
  status,
  completed,
  sets,
  onPress,
}: {
  number: string;
  name: string;
  detail: string;
  status: string;
  completed?: boolean;
  sets: number;
  onPress?: () => void;
}) {
  return (
    <Pressable style={styles.exerciseRow} onPress={onPress}>
      <View style={[styles.numberBadge, completed && styles.numberBadgeDone]}>
        <Text style={[styles.numberText, completed && styles.numberTextDone]}>
          {completed ? "✓" : number}
        </Text>
      </View>
      <View style={styles.exerciseCopy}>
        <Text numberOfLines={1} style={styles.exerciseName}>
          {name}
        </Text>
        <Text numberOfLines={1} style={styles.exerciseDetail}>
          {detail}
        </Text>
      </View>
      <View style={styles.exerciseMeta}>
        <Text style={styles.exerciseWeight}>{status}</Text>
        <Text style={styles.exerciseSets}>{sets} sets</Text>
      </View>
    </Pressable>
  );
}

export default function HomeScreen() {
  const workout = useStartWorkout();
  const [cachedSession, setCachedSession] = useState<WorkoutDetail | null>(null);
  const [todayNutrition, setTodayNutrition] = useState<{
    totalKcal: number;
    totalProtein: number;
    totalCarb: number;
    totalFat: number;
  } | null>(null);

  useFocusEffect(
    useCallback(() => {
      workoutOffline.getCachedSession().then((s) => {
        if (s && s.status === "IN_PROGRESS") {
          setCachedSession(s);
        } else {
          setCachedSession(null);
        }
      });
      const session = getAuthSession();
      nutritionApi
        .getDailySummary(session?.profileId || 1)
        .then((res) => {
          if (res?.data?.summary) {
            setTodayNutrition(res.data.summary);
          }
        })
        .catch(() => {});
    }, [])
  );

  const state = useApiData(async (signal) => {
    const [profile, plan, today, summary, records, history, activeSession] = await Promise.all([
      userApi.profile(signal),
      userApi.activePlan(signal),
      userApi.todayWorkout(signal),
      userApi.progressSummary(signal),
      userApi.personalRecords(signal),
      userApi.history("WEEK", signal),
      userApi.activeSession(signal),
    ]);
    return { profile, plan, today, summary, records, history, activeSession };
  });
  const { profile, plan, today, summary, records = [], history = [] } = state.data || {};
  const activeSession = state.data?.activeSession ?? cachedSession;
  const weeklyVolume = history.reduce((sum, item) => sum + Number(item.totalVolume), 0) / 1000;
  const recentVolumes = history.slice(0, 3).reverse().map((item) => Number(item.totalVolume));
  const maxVolume = Math.max(1, ...recentVolumes);
  const record = records[0];
  const target = Number(plan?.totalDays || profile?.sessionsPerWeek || 0);
  const completed = Number(plan?.completedThisWeek ?? history.length);

  const todayCompletedSession = history.find((item) => isToday(item.endTime || item.startTime));
  const hasCompletedToday = !!todayCompletedSession;
  const hasActiveSession = Boolean(activeSession && activeSession.status === "IN_PROGRESS");
  const canStartOrContinue = hasActiveSession || (!hasCompletedToday && !!today);
  const isButtonDisabled = !canStartOrContinue || workout.busy;

  let buttonLabel = "BẮT ĐẦU BUỔI TẬP";
  let buttonIcon = "▶";

  if (workout.busy) {
    buttonLabel = "ĐANG MỞ…";
  } else if (hasActiveSession) {
    buttonLabel = "TIẾP TỤC BUỔI TẬP";
    buttonIcon = "▶";
  } else if (hasCompletedToday) {
    buttonLabel = "ĐÃ HOÀN THÀNH BUỔI TẬP HÔM NAY";
    buttonIcon = "✓";
  } else if (!today) {
    buttonLabel = "HÔM NAY LÀ NGÀY NGHỈ";
    buttonIcon = "";
  }

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={state.loading} onRefresh={state.refresh} tintColor={colors.green} />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <SharedHeader
          title="Tập Luyện"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onAvatarPress={() => router.replace("/profile")}
        />

        <DataState {...state} retry={state.refresh} />
        <DataState loading={false} error={workout.error} />
        {state.data && (
          <>
            <View style={styles.greetingRow}>
              <View style={styles.greetingCopy}>
                <Text style={styles.greeting}>
                  Xin chào, {profile?.fullName} <Text style={styles.wave}>👋</Text>
                </Text>
                <Text style={styles.subtitle}>Cùng cố gắng hoàn thành mục tiêu hôm nay</Text>
              </View>
              <View style={styles.streak}>
                <Text style={styles.streakText}>🔥 {summary?.currentStreak ?? 0} DAY STREAK</Text>
              </View>
            </View>

            {/* HERO CARD: BUỔI TẬP HÔM NAY */}
            <View style={styles.workoutCard}>
              <WorkoutBackdrop />
              <View style={styles.workoutTopline}>
                <Text style={styles.todayBadge}>● BUỔI TẬP HÔM NAY</Text>
                <Text style={styles.dateBadge}>
                  ◷ {new Date().toLocaleDateString("vi-VN", { weekday: "long" })}
                </Text>
              </View>
              <View style={styles.workoutInfo}>
                <View style={styles.pushTitleRow}>
                  <Text style={styles.pushTitle}>
                    {today?.dayName ||
                      (hasCompletedToday ? todayCompletedSession?.dayName : null) ||
                      "Hôm nay không có buổi tập"}
                  </Text>
                  <Text style={styles.levelBadge}>{levelLabel(plan?.level)}</Text>
                </View>
                <Text style={styles.workoutDetails}>
                  {hasCompletedToday
                    ? `${today?.totalExercises ?? todayCompletedSession?.totalExercises ?? 0} bài tập • Đã hoàn thành`
                    : today
                      ? `${today.totalExercises} bài tập • ${today.totalSets} sets`
                      : plan
                        ? "Ngày nghỉ phục hồi"
                        : "Chưa có lịch tập"}
                </Text>
                <View style={styles.progressRow}>
                  {Array.from({ length: target }, (_, index) => (
                    <View
                      key={index}
                      style={[styles.progressSegment, index < completed && styles.progressActive]}
                    />
                  ))}
                </View>
                <Pressable
                  style={[
                    styles.startButton,
                    hasCompletedToday && !hasActiveSession && styles.completedButton,
                    !today && !hasCompletedToday && !hasActiveSession && styles.restButton,
                  ]}
                  disabled={isButtonDisabled}
                  onPress={() => {
                    if (isButtonDisabled) return;
                    if (hasActiveSession) {
                      router.push({
                        pathname: "/workout",
                        params: { sessionId: activeSession?.workoutSessionId },
                      });
                      return;
                    }
                    workout.start(today?.dayId);
                  }}
                >
                  {buttonIcon ? (
                    <Text
                      style={[
                        styles.startIcon,
                        hasCompletedToday && !hasActiveSession && styles.completedIcon,
                      ]}
                    >
                      {buttonIcon}
                    </Text>
                  ) : null}
                  <Text
                    style={[
                      styles.startText,
                      hasCompletedToday && !hasActiveSession && styles.completedText,
                      !today && !hasCompletedToday && !hasActiveSession && styles.restText,
                    ]}
                  >
                    {buttonLabel}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* ĐIỀU HƯỚNG NHANH CHÍNH: LỊCH TẬP CỦA TÔI & TIẾN TRÌNH CỦA TÔI */}
            <View style={styles.primaryNavRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xem lịch tập của tôi"
                style={styles.primaryNavCard}
                onPress={() => router.push("/plans")}
              >
                <View style={styles.primaryNavTop}>
                  <View style={styles.primaryNavIconBox}>
                    <Text style={styles.primaryNavIcon}>📅</Text>
                  </View>
                  <Text style={styles.primaryNavArrow}>Xem ›</Text>
                </View>
                <Text style={styles.primaryNavTitle}>Lịch tập của tôi</Text>
                <Text numberOfLines={1} style={styles.primaryNavSub}>
                  {plan ? `${plan.title} • ${completed}/${target} buổi` : "Chưa có lịch tập • Chọn ngay"}
                </Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Xem tiến trình của tôi"
                style={styles.primaryNavCard}
                onPress={() => router.push("/progress")}
              >
                <View style={styles.primaryNavTop}>
                  <View style={[styles.primaryNavIconBox, { backgroundColor: "#1E2A22" }]}>
                    <Text style={styles.primaryNavIcon}>📈</Text>
                  </View>
                  <Text style={styles.primaryNavArrow}>Chi tiết ›</Text>
                </View>
                <Text style={styles.primaryNavTitle}>Tiến trình của tôi</Text>
                <Text numberOfLines={1} style={styles.primaryNavSub}>
                  {summary?.totalSessions ?? 0} buổi • {formatNumber(weeklyVolume)}T tuần này
                </Text>
              </Pressable>
            </View>

            {/* TIẾN TRÌNH TUẦN NÀY */}
            <SectionHeader title="TIẾN TRÌNH TUẦN NÀY" action="Xem tiến trình →" onPress={() => router.push("/progress")} />
            <View style={styles.statsRow}>
              <StatCard label="Số buổi" value={String(completed)} suffix={target ? `/${target}` : ""}>
                <View style={styles.miniDots}>
                  {Array.from({ length: target }, (_, index) => (
                    <View key={index} style={index < completed ? styles.dotActive : styles.dot} />
                  ))}
                </View>
              </StatCard>
              <StatCard label="Khối lượng" value={formatNumber(weeklyVolume)} suffix="T">
                <View style={styles.miniBars}>
                  {recentVolumes.map((volume, index) => (
                    <View key={index} style={[styles.barMedium, { height: Math.max(4, (volume / maxVolume) * 18) }]} />
                  ))}
                </View>
              </StatCard>
              <StatCard label="Personal Record" value={formatNumber(record?.maxWeight)} suffix="KG">
                <Text numberOfLines={1} style={styles.recordText}>
                  {record?.exerciseName || "Chưa có PR"}
                </Text>
                <Text style={styles.recordDelta}>{record ? "Thành tích cao nhất" : "—"}</Text>
              </StatCard>
            </View>

            {/* DINH DƯỠNG HÔM NAY (Rút gọn, liên kết trực tiếp sang tab Dinh dưỡng) */}
            <SectionHeader
              title="DINH DƯỠNG HÔM NAY"
              action="Mở Dinh dưỡng →"
              onPress={() => router.replace("/nutrition" as any)}
            />
            <Pressable style={styles.nutritionCard} onPress={() => router.replace("/nutrition" as any)}>
              <View style={styles.nutritionMainRow}>
                <View>
                  <Text style={styles.nutritionKcalValue}>
                    {Math.round(todayNutrition?.totalKcal || 0)}{" "}
                    <Text style={styles.nutritionKcalUnit}>Kcal</Text>
                  </Text>
                  <Text style={styles.nutritionSubText}>Đã nạp hôm nay • Chạm để xem nhật ký</Text>
                </View>
                <Pressable
                  style={styles.nutritionScanButton}
                  onPress={(e) => {
                    e.stopPropagation();
                    router.push("/nutrition/camera" as any);
                  }}
                >
                  <Text style={styles.nutritionScanIcon}>📸</Text>
                  <Text style={styles.nutritionScanText}>Quét bữa ăn</Text>
                </Pressable>
              </View>
              <View style={styles.nutritionMacroRow}>
                <View style={styles.nutritionMacroItem}>
                  <Text style={[styles.nutritionMacroDot, { color: "#FF5252" }]}>● Protein</Text>
                  <Text style={styles.nutritionMacroVal}>{Math.round(todayNutrition?.totalProtein || 0)}g</Text>
                </View>
                <View style={styles.nutritionMacroItem}>
                  <Text style={[styles.nutritionMacroDot, { color: "#FFB300" }]}>● Carb</Text>
                  <Text style={styles.nutritionMacroVal}>{Math.round(todayNutrition?.totalCarb || 0)}g</Text>
                </View>
                <View style={styles.nutritionMacroItem}>
                  <Text style={[styles.nutritionMacroDot, { color: "#00BCD4" }]}>● Fat</Text>
                  <Text style={styles.nutritionMacroVal}>{Math.round(todayNutrition?.totalFat || 0)}g</Text>
                </View>
              </View>
            </Pressable>

            {/* DANH SÁCH BÀI TẬP HÔM NAY */}
            <SectionHeader
              title="DANH SÁCH BÀI TẬP HÔM NAY"
              action={
                hasCompletedToday && !hasActiveSession
                  ? "Đã hoàn thành ✓"
                  : today
                    ? `${today.totalExercises} bài • ${today.totalSets} sets`
                    : ""
              }
            />
            <View style={styles.exerciseList}>
              {today?.exercises.map((exercise, index) => (
                <ExerciseRow
                  key={exercise.configId}
                  number={String(index + 1).padStart(2, "0")}
                  name={exercise.exerciseName}
                  detail={`${exercise.sets} sets • ${exercise.reps} reps`}
                  status={hasCompletedToday && !hasActiveSession ? "Đã hoàn thành" : `Nghỉ ${exercise.restTime}s`}
                  sets={exercise.sets}
                  completed={hasCompletedToday && !hasActiveSession}
                  onPress={() =>
                    router.push({ pathname: "/exercises/[id]", params: { id: exercise.exerciseId } })
                  }
                />
              ))}
              {!today?.exercises.length && (
                <Text style={styles.emptyExerciseText}>
                  {hasCompletedToday && !hasActiveSession
                    ? `Đã hoàn thành buổi tập ${todayCompletedSession?.dayName || ""} hôm nay.`
                    : today
                      ? "Chưa có bài tập"
                      : "Hôm nay không có buổi tập"}
                </Text>
              )}
            </View>

            {/* TIỆN ÍCH BỔ SUNG */}
            <SectionHeader title="KHÁM PHÁ NHANH" />
            <View style={styles.shortcutsGrid}>
              <Pressable style={styles.shortcut} onPress={() => router.push("/templates")}>
                <AppIcon name="sparkles" size={20} color={colors.green} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.shortcutTitle}>Lịch mẫu</Text>
                  <Text style={styles.shortcutDetail}>Khám phá giáo án mẫu</Text>
                </View>
              </Pressable>
              <Pressable style={styles.shortcut} onPress={() => router.push("/history")}>
                <AppIcon name="clock" size={20} color={colors.green} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.shortcutTitle}>Lịch sử tập</Text>
                  <Text style={styles.shortcutDetail}>{summary?.totalSessions ?? 0} buổi đã tập</Text>
                </View>
              </Pressable>
            </View>

            <View style={styles.quoteCard}>
              <View style={{ marginRight: 10 }}>
                <AppIcon name="flame" size={22} color={colors.orange} />
              </View>
              <View style={styles.quoteCopy}>
                <Text style={styles.quoteTitle}>&ldquo;Consistency over perfection.&rdquo;</Text>
                <Text style={styles.quoteDetail}>Tập đều đặn, kết quả sẽ tự đến.</Text>
              </View>
              <Text style={styles.quoteNumber}>99</Text>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 88 },
  greetingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  greetingCopy: { flex: 1 },
  greeting: { color: colors.text, fontSize: 18, fontWeight: "800" },
  wave: { fontSize: 16 },
  subtitle: { color: colors.muted, fontSize: 12, marginTop: 4 },
  streak: {
    backgroundColor: colors.surfaceRaised,
    borderRadius: 16,
    paddingHorizontal: 11,
    paddingVertical: 7,
    marginLeft: 8,
    borderWidth: 1,
    borderColor: "#2C3234",
  },
  streakText: { color: "#F5B54B", fontSize: 11, fontWeight: "900" },
  workoutCard: {
    minHeight: 236,
    overflow: "hidden",
    borderRadius: 14,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 14,
    position: "relative",
  },
  workoutBackdrop: {
    ...StyleSheet.absoluteFill,
    opacity: 0.65,
    backgroundColor: "#152222",
  },
  weightPlateLarge: {
    position: "absolute",
    width: 190,
    height: 190,
    borderRadius: 100,
    backgroundColor: "#223235",
    right: -38,
    bottom: -60,
    borderWidth: 16,
    borderColor: "#2D4141",
  },
  weightPlateSmall: {
    position: "absolute",
    width: 100,
    height: 100,
    borderRadius: 60,
    backgroundColor: "#1C2C2D",
    left: 12,
    bottom: -26,
    borderWidth: 9,
    borderColor: "#304343",
  },
  barbell: {
    position: "absolute",
    height: 7,
    width: "120%",
    backgroundColor: "#5C6B67",
    transform: [{ rotate: "-7deg" }],
    left: -12,
    bottom: 70,
  },
  backdropShade: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(3, 7, 8, .56)",
  },
  workoutTopline: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 14,
  },
  todayBadge: {
    color: colors.green,
    backgroundColor: "#163B18",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 10,
    fontWeight: "900",
  },
  dateBadge: {
    color: colors.muted,
    backgroundColor: "#2A3030",
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 11,
    fontWeight: "700",
  },
  workoutInfo: { marginTop: 48, padding: 14 },
  pushTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  pushTitle: { color: colors.text, fontSize: 22, fontWeight: "900" },
  levelBadge: {
    color: colors.orange,
    backgroundColor: "#42291E",
    borderRadius: 5,
    paddingHorizontal: 7,
    paddingVertical: 3,
    fontSize: 10,
    fontWeight: "900",
  },
  workoutDetails: { color: colors.text, fontSize: 12, marginTop: 4 },
  progressRow: { flexDirection: "row", gap: 5, marginTop: 12 },
  progressSegment: {
    flex: 1,
    height: 4,
    borderRadius: 3,
    backgroundColor: "#465151",
  },
  progressActive: { backgroundColor: colors.green },
  startButton: {
    height: 42,
    borderRadius: 10,
    backgroundColor: colors.green,
    marginTop: 14,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  startIcon: { color: "#0D170B", fontSize: 13 },
  startText: { color: "#0D170B", fontSize: 13, fontWeight: "900", letterSpacing: 0.3 },
  completedButton: {
    backgroundColor: "#132216",
    borderWidth: 1,
    borderColor: "#2B4732",
  },
  completedIcon: {
    color: colors.green,
    fontSize: 13,
    fontWeight: "900",
  },
  completedText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.3,
  },
  restButton: {
    backgroundColor: "#161B1D",
    borderWidth: 1,
    borderColor: "#252E30",
  },
  restText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 0.3,
  },

  /* 2 Thẻ điều hướng chính: Lịch tập của tôi & Tiến trình của tôi */
  primaryNavRow: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 20,
  },
  primaryNavCard: {
    flex: 1,
    backgroundColor: colors.surfaceRaised,
    borderRadius: 13,
    padding: 13,
    borderWidth: 1,
    borderColor: "#283335",
  },
  primaryNavTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 10,
  },
  primaryNavIconBox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: "#1A2916",
    alignItems: "center",
    justifyContent: "center",
  },
  primaryNavIcon: {
    fontSize: 17,
  },
  primaryNavArrow: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
  },
  primaryNavTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  primaryNavSub: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 3,
  },

  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 10,
  },
  sectionTitle: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "900",
    letterSpacing: 0.4,
  },
  sectionAction: { color: colors.green, fontSize: 12, fontWeight: "800" },
  statsRow: { flexDirection: "row", gap: 8, marginBottom: 20 },
  statCard: {
    flex: 1,
    minHeight: 88,
    padding: 10,
    borderRadius: 11,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: "#222A2C",
  },
  statLabelRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  statLabel: { color: colors.muted, fontSize: 11, fontWeight: "700" },
  statSpark: { color: colors.green, fontSize: 12 },
  statValueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    marginTop: 8,
    gap: 3,
  },
  statValue: { color: colors.text, fontSize: 19, fontWeight: "900" },
  statSuffix: { color: colors.green, fontSize: 11, fontWeight: "800" },
  miniDots: { flexDirection: "row", gap: 6, marginTop: 10 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.dim },
  dotActive: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.green,
  },
  miniBars: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 5,
    height: 18,
    marginTop: 6,
  },
  barMedium: { width: 5, height: 12, borderRadius: 2, backgroundColor: colors.green },
  recordText: { color: colors.muted, fontSize: 11, marginTop: 4 },
  recordDelta: {
    color: colors.orange,
    fontSize: 10,
    fontWeight: "700",
    marginTop: 2,
  },

  nutritionCard: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: 15,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: colors.line,
  },
  nutritionMainRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
    gap: 10,
  },
  nutritionKcalValue: {
    color: colors.text,
    fontSize: 25,
    fontWeight: "900",
  },
  nutritionKcalUnit: {
    color: colors.orange,
    fontSize: 15,
    fontWeight: "700",
  },
  nutritionSubText: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  nutritionScanButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.orange,
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 10,
  },
  nutritionScanIcon: {
    fontSize: 15,
    marginRight: 6,
  },
  nutritionScanText: {
    color: "#FFFFFF",
    fontSize: 13,
    fontWeight: "700",
  },
  nutritionMacroRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingTop: 11,
    borderTopWidth: 1,
    borderTopColor: colors.surfaceRaised,
  },
  nutritionMacroItem: {
    alignItems: "center",
  },
  nutritionMacroDot: {
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 3,
  },
  nutritionMacroVal: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },

  exerciseList: { gap: 8, marginBottom: 20 },
  exerciseRow: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    padding: 10,
    borderRadius: 11,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: "#222A2C",
  },
  numberBadge: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: colors.surfaceSoft,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 10,
  },
  numberBadgeDone: { backgroundColor: "#1B461B" },
  numberText: { color: colors.muted, fontSize: 11, fontWeight: "900" },
  numberTextDone: { color: colors.green, fontSize: 15 },
  exerciseCopy: { flex: 1, minWidth: 0 },
  exerciseName: { color: colors.text, fontSize: 13, fontWeight: "800" },
  exerciseDetail: { color: colors.muted, fontSize: 11, marginTop: 3 },
  emptyExerciseText: { color: colors.muted, fontSize: 12 },
  exerciseMeta: { alignItems: "flex-end", marginLeft: 8 },
  exerciseWeight: { color: colors.text, fontSize: 11, fontWeight: "800" },
  exerciseSets: { color: colors.muted, fontSize: 11, marginTop: 2 },

  shortcutsGrid: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  shortcut: {
    flex: 1,
    minHeight: 58,
    borderRadius: 11,
    backgroundColor: colors.surfaceRaised,
    borderWidth: 1,
    borderColor: "#222A2C",
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    gap: 10,
  },
  shortcutIcon: {
    color: colors.green,
    fontSize: 20,
    width: 22,
    textAlign: "center",
  },
  shortcutTitle: { color: colors.text, fontSize: 13, fontWeight: "800" },
  shortcutDetail: { color: colors.muted, fontSize: 11, marginTop: 2 },
  quoteCard: {
    minHeight: 60,
    borderRadius: 11,
    backgroundColor: colors.surface,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#222A2C",
  },
  quoteIcon: {
    color: colors.orange,
    fontSize: 24,
    fontWeight: "900",
    marginRight: 10,
  },
  quoteCopy: { flex: 1 },
  quoteTitle: { color: colors.text, fontSize: 12, fontWeight: "800" },
  quoteDetail: { color: colors.muted, fontSize: 11, marginTop: 2 },
  quoteNumber: { color: colors.green, fontSize: 12, fontWeight: "900" },
});
