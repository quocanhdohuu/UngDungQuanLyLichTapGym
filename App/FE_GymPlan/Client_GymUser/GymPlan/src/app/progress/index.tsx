import { getAuthSession } from "@/auth-session";
import { AppIcon } from "@/components/common/app-icon";
import { DataState } from "@/components/common/data-state";
import { SharedHeader } from "@/components/common/shared-header";
import { useApiData } from "@/hooks/use-api-data";
import { nutritionApi } from "@/services/nutrition-api";
import { formatDate, formatNumber, ProgressSummary, WorkoutHistory, userApi } from "@/services/user-api";
import { router } from "expo-router";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202425",
  line: "#2A3133",
  soft: "#2A302F",
  text: "#EEF0ED",
  muted: "#B5BDB2",
  dim: "#737D76",
  green: "#8CFF2E",
  greenDark: "#21431E",
  orange: "#FF8B2B",
};

function OverviewCard({ summary }: { summary: ProgressSummary | null }) {
  return (
    <View style={styles.overviewCard}>
      <View style={styles.overviewItem}>
        <AppIcon name="dumbbell" size={16} color={colors.green} />
        <Text style={styles.overviewLabel}>Buổi tập</Text>
        <Text style={styles.overviewValue}>{formatNumber(summary?.totalSessions)}</Text>
        <Text style={styles.overviewHint}>Tổng số</Text>
      </View>
      <View style={styles.overviewItem}>
        <AppIcon name="scale" size={16} color={colors.green} />
        <Text style={styles.overviewLabel}>Khối lượng</Text>
        <Text style={styles.overviewValue}>{formatNumber(summary?.totalVolumeTon)}</Text>
        <Text style={styles.overviewHint}>Tấn tập</Text>
      </View>
      <View style={styles.overviewItem}>
        <AppIcon name="flame" size={16} color={colors.orange} />
        <Text style={styles.overviewLabel}>Chuỗi ngày</Text>
        <Text style={[styles.overviewValue, styles.orangeValue]}>
          {formatNumber(summary?.currentStreak)} <Text style={styles.fire}>ngày</Text>
        </Text>
        <Text style={styles.overviewHint}>Liên tiếp</Text>
      </View>
    </View>
  );
}

function VolumeChart({ sessions }: { sessions: WorkoutHistory[] }) {
  const recent = sessions.slice(0, 7).reverse();
  if (!recent.length) return null;

  const volumes = recent.map((s) => Number(s.totalVolume || 0));
  const maxVol = Math.max(1, ...volumes);

  return (
    <View style={styles.chartCard}>
      <View style={styles.chartHeader}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <AppIcon name="chart" size={16} color={colors.green} />
          <Text style={styles.sectionTitle}>KHỐI LƯỢNG {recent.length} BUỔI GẦN NHẤT</Text>
        </View>
        <Text style={styles.chartUnit}>Đơn vị: kg</Text>
      </View>
      <View style={styles.barsRow}>
        {recent.map((item) => {
          const vol = Number(item.totalVolume || 0);
          const barHeight = Math.max(8, Math.round((vol / maxVol) * 86));
          const d = new Date(item.startTime);
          const label = Number.isNaN(d.getTime())
            ? "—"
            : `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}`;
          return (
            <Pressable
              key={item.workoutSessionId}
              style={styles.barCol}
              onPress={() =>
                router.push({ pathname: "/history/[id]", params: { id: item.workoutSessionId } })
              }
            >
              <Text style={styles.barVal}>
                {vol >= 1000 ? `${(vol / 1000).toFixed(1)}T` : Math.round(vol)}
              </Text>
              <View style={styles.barTrack}>
                <View style={[styles.barFill, { height: barHeight }]} />
              </View>
              <Text style={styles.barLabel}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export default function ProgressScreen() {
  const overview = useApiData(async (signal) => {
    const auth = getAuthSession();
    const [summary, records, recentHistory, nutrition7d, metrics] = await Promise.all([
      userApi.progressSummary(signal),
      userApi.personalRecords(signal),
      userApi.history("ALL", signal),
      nutritionApi.getRangeSummary(auth?.profileId || 1, 7).catch(() => null),
      userApi.bodyMetrics(signal).catch(() => []),
    ]);
    return { summary, records, recentHistory, nutrition7d, metrics };
  });

  const summary = overview.data?.summary ?? null;
  const records = overview.data?.records ?? [];
  const recentHistory = overview.data?.recentHistory ?? [];
  const latestThree = recentHistory.slice(0, 3);
  const weekSessions = recentHistory.filter(
    (s) => Date.now() - new Date(s.startTime).getTime() <= 7 * 86400000
  ).length;
  const loggedDays = (overview.data?.nutrition7d?.data?.days || []).filter((d) => d.totalKcal > 0);
  const avgKcal = loggedDays.length
    ? Math.round(loggedDays.reduce((sum, d) => sum + d.totalKcal, 0) / loggedDays.length)
    : null;
  const metricsWithWeight = (overview.data?.metrics || []).filter((m) => m.weight != null);
  const weightDelta =
    metricsWithWeight.length >= 2
      ? Number((Number(metricsWithWeight[0].weight) - Number(metricsWithWeight[1].weight)).toFixed(1))
      : null;

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl refreshing={overview.loading} onRefresh={overview.refresh} tintColor={colors.green} />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <SharedHeader
          title="Tiến Trình"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/home"))}
          onAvatarPress={() => router.replace("/profile")}
        />

        <DataState
          {...overview}
          retry={overview.refresh}
          empty={!!overview.data && !summary?.totalSessions && "Chưa có dữ liệu tiến trình"}
        />

        {overview.data && (
          <>
            <OverviewCard summary={summary} />

            {/* WEEKLY CHECK-IN: GHÉP TẬP LUYỆN + DINH DƯỠNG + CÂN NẶNG */}
            <View style={styles.checkInCard}>
              <Text style={styles.sectionTitle}>WEEKLY CHECK-IN (7 NGÀY QUA)</Text>
              <View style={styles.checkInRow}>
                <View style={styles.checkInItem}>
                  <Text style={styles.checkInLabel}>Buổi tập</Text>
                  <Text style={styles.checkInVal}>{weekSessions} buổi</Text>
                </View>
                <View style={styles.checkInItem}>
                  <Text style={styles.checkInLabel}>Calo TB/ngày</Text>
                  <Text style={[styles.checkInVal, { color: colors.orange }]}>
                    {avgKcal != null ? `${avgKcal}` : "—"}
                  </Text>
                </View>
                <View style={styles.checkInItem}>
                  <Text style={styles.checkInLabel}>Cân nặng</Text>
                  <Text
                    style={[
                      styles.checkInVal,
                      weightDelta != null && weightDelta !== 0
                        ? { color: weightDelta < 0 ? "#38BDF8" : colors.orange }
                        : null,
                    ]}
                  >
                    {weightDelta != null
                      ? `${weightDelta > 0 ? `+${weightDelta}` : weightDelta} kg`
                      : "—"}
                  </Text>
                </View>
              </View>
            </View>

            <VolumeChart sessions={recentHistory} />

            {/* PERSONAL RECORD */}
            <View style={styles.cardBlock}>
              <View style={styles.blockHeader}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <AppIcon name="trophy" size={16} color={colors.orange} />
                  <Text style={styles.sectionTitle}>PERSONAL RECORD (PR)</Text>
                </View>
                <Text style={styles.blockCount}>{records.length} bài</Text>
              </View>

              {!records.length && (
                <Text style={styles.emptyHint}>Chưa có Personal Record được ghi nhận.</Text>
              )}

              {records.map((record) => {
                const isNewToday =
                  record.achievedAt &&
                  new Date(record.achievedAt).toDateString() === new Date().toDateString();
                return (
                  <Pressable
                    key={record.exerciseId}
                    style={styles.recordRow}
                    onPress={() =>
                      router.push({ pathname: "/exercises/[id]", params: { id: record.exerciseId } })
                    }
                  >
                    <View style={{ flex: 1 }}>
                      <Text style={styles.recordName}>{record.exerciseName}</Text>
                      <Text style={styles.recordDate}>
                        Tập gần nhất: {formatDate(record.latestWorkout)}
                      </Text>
                    </View>
                    <View style={styles.recordRight}>
                      <Text style={styles.recordBadge}>
                        {formatNumber(record.maxWeight)} KG
                        {record.maxReps ? ` × ${record.maxReps}` : ""}
                      </Text>
                      {record.e1rm ? (
                        <Text style={styles.e1rmText}>e1RM ≈ {formatNumber(record.e1rm)} kg</Text>
                      ) : null}
                      {isNewToday && <Text style={styles.newPrBadge}>PR MỚI</Text>}
                    </View>
                  </Pressable>
                );
              })}
            </View>

            {/* 3 BUỔI TẬP GẦN NHẤT */}
            <View style={styles.cardBlock}>
              <View style={styles.blockHeader}>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <AppIcon name="clock" size={16} color={colors.green} />
                  <Text style={styles.sectionTitle}>BUỔI TẬP GẦN ĐÂY</Text>
                </View>
                <Pressable onPress={() => router.push("/history")} hitSlop={8}>
                  <Text style={styles.viewAllText}>Xem tất cả ›</Text>
                </Pressable>
              </View>

              {!latestThree.length && (
                <Text style={styles.emptyHint}>Chưa có buổi tập hoàn thành.</Text>
              )}

              {latestThree.map((workout) => (
                <Pressable
                  key={workout.workoutSessionId}
                  style={styles.recentRow}
                  onPress={() =>
                    router.push({
                      pathname: "/history/[id]",
                      params: { id: workout.workoutSessionId },
                    })
                  }
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recentTitle}>
                      {workout.dayName || workout.planTitle || "Buổi tập"}
                    </Text>
                    <Text style={styles.recentSub}>
                      {formatDate(workout.startTime)} • {workout.totalExercises} bài •{" "}
                      {formatNumber(Number(workout.totalVolume) / 1000)} tấn
                    </Text>
                  </View>
                  <AppIcon name="chevron-right" size={18} color={colors.muted} />
                </Pressable>
              ))}
            </View>

            <Pressable style={styles.previousButton} onPress={() => router.push("/history")}>
              <AppIcon name="calendar" size={16} color={colors.green} />
              <Text style={styles.previousText}>
                Xem toàn bộ lịch sử tập luyện ({recentHistory.length} buổi)
              </Text>
            </Pressable>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 96 },
  overviewCard: {
    minHeight: 112,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 10,
    flexDirection: "row",
    gap: 8,
    marginBottom: 14,
  },
  overviewItem: {
    flex: 1,
    borderRadius: 10,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    gap: 3,
  },
  overviewLabel: { color: colors.muted, fontSize: 11, fontWeight: "700", marginTop: 2 },
  overviewValue: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "900",
  },
  overviewHint: { color: colors.dim, fontSize: 10, fontWeight: "600" },
  orangeValue: { color: colors.orange },
  fire: { fontSize: 11, color: colors.orange },

  checkInCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#2C4B24",
    padding: 13,
    marginBottom: 14,
    gap: 10,
  },
  checkInRow: {
    flexDirection: "row",
    gap: 8,
  },
  checkInItem: {
    flex: 1,
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    alignItems: "center",
    gap: 3,
  },
  checkInLabel: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  checkInVal: {
    color: colors.green,
    fontSize: 16,
    fontWeight: "900",
  },
  e1rmText: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
  },

  chartCard: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 14,
  },
  chartHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
  },
  chartUnit: {
    color: colors.muted,
    fontSize: 11,
  },
  barsRow: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    gap: 6,
    height: 126,
  },
  barCol: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 5,
  },
  barVal: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
  },
  barTrack: {
    width: "100%",
    maxWidth: 28,
    height: 88,
    backgroundColor: colors.cardRaised,
    borderRadius: 6,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.green,
    borderRadius: 6,
  },
  barLabel: {
    color: colors.muted,
    fontSize: 10,
    fontWeight: "700",
  },

  cardBlock: {
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 14,
    marginBottom: 14,
  },
  blockHeader: {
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
  blockCount: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  emptyHint: {
    color: colors.muted,
    fontSize: 12,
  },
  recordRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 11,
    marginBottom: 8,
    gap: 10,
  },
  recordName: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  recordDate: {
    color: colors.muted,
    fontSize: 11,
    marginTop: 2,
  },
  recordRight: {
    alignItems: "flex-end",
    gap: 4,
  },
  recordBadge: {
    color: colors.orange,
    backgroundColor: "#3D2617",
    borderRadius: 7,
    paddingHorizontal: 8,
    paddingVertical: 4,
    fontSize: 12,
    fontWeight: "900",
  },
  newPrBadge: {
    color: "#0D1508",
    backgroundColor: colors.green,
    borderRadius: 5,
    paddingHorizontal: 6,
    paddingVertical: 2,
    fontSize: 10,
    fontWeight: "900",
  },
  viewAllText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
  },
  recentRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: colors.cardRaised,
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    gap: 8,
  },
  recentTitle: {
    color: colors.text,
    fontSize: 14,
    fontWeight: "800",
  },
  recentSub: {
    color: colors.muted,
    fontSize: 12,
    marginTop: 2,
  },
  previousButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 14,
  },
  previousText: { color: colors.text, fontSize: 13, fontWeight: "800" },
});
