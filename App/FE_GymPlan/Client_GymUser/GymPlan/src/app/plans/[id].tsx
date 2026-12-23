import { Confirm, useAction } from "@/components/common/flow-ui";
import { DataState } from "@/components/common/data-state";
import { showToast } from "@/components/common/toast";
import { colors, styles } from "@/components/plans/plan-styles";
import { RoutineCard, WorkoutDay } from "@/components/plans/workout-plan";
import { useApiData } from "@/hooks/use-api-data";
import { userApi } from "@/services/user-api";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function ActivePlanDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // The active-plan API already includes sp_GetWorkoutPlanDetail's days and media.
  const state = useApiData(userApi.activePlan, id);
  const plan = state.data?.planId === Number(id) ? state.data : null;
  const [selectedDay, setSelectedDay] = useState<number | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const action = useAction();
  const expandedDay = selectedDay ?? plan?.days[0]?.dayId;
  const emptyMessage = state.data
    ? "Lịch tập không tồn tại hoặc không còn là lịch đang hoạt động của bạn."
    : "Bạn chưa có lịch tập đang hoạt động";

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={state.loading} onRefresh={state.refresh} tintColor={colors.green} />
        }
      >
        <View style={styles.detailHeader}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại lịch tập"
            hitSlop={8}
            style={styles.backButton}
            onPress={() => router.canGoBack() ? router.back() : router.replace("/plans")}
          >
            <Text style={styles.backIcon}>←</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.detailTitle}>Chi tiết lịch tập</Text>
        </View>
        <DataState {...state} retry={state.refresh} empty={!plan && emptyMessage} />
        {plan && (
          <>
            <RoutineCard plan={plan} showDetails />
            {plan.days.map((day) => (
              <WorkoutDay
                key={day.dayId}
                title={`NGÀY ${day.dayOrder} – ${day.dayName}`}
                details={[
                  day.weekDay ? day.weekDay === 7 ? "Chủ nhật" : `Thứ ${day.weekDay + 1}` : null,
                  `${day.exercises.length} bài tập`,
                ].filter(Boolean).join(" • ")}
                icon="⚒"
                expanded={expandedDay === day.dayId}
                onPress={() => setSelectedDay(expandedDay === day.dayId ? 0 : day.dayId)}
                today={false}
                exercises={day.exercises}
                showVideoPreview
              />
            ))}
            {!plan.days.length && <Text style={styles.dayDetails}>Lịch tập chưa có ngày tập</Text>}
            {plan.isTemplate === false && (
              <View style={[styles.actionRow, { marginTop: 18, marginBottom: 0 }]}>
                <Pressable
                  style={[styles.actionButton, { borderWidth: 1, borderColor: "#2C5923" }]}
                  onPress={() =>
                    router.push({ pathname: "/plans/create", params: { editPlanId: plan.planId } })
                  }
                >
                  <Text style={[styles.actionText, { color: colors.green }]}>✎ Sửa lịch này</Text>
                </Pressable>
                <Pressable
                  style={[styles.actionButton, { backgroundColor: "#341C1E" }]}
                  onPress={() => {
                    action.setError(null);
                    setConfirmDelete(true);
                  }}
                >
                  <Text style={[styles.actionText, { color: "#FF9C9C" }]}>Xóa lịch cá nhân</Text>
                </Pressable>
              </View>
            )}
            <View style={[styles.actionRow, { marginTop: 14 }]}>
              <Pressable style={styles.actionButton} onPress={() => router.push("/plans/create")}>
                <Text style={styles.actionPlus}>＋</Text>
                <Text style={styles.actionText}>Tạo lịch mới</Text>
              </Pressable>
              <Pressable style={styles.actionButton} onPress={() => router.push("/templates")}>
                <Text style={styles.actionIcon}>✣</Text>
                <Text style={styles.actionText}>Đổi lịch mẫu</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
      <Confirm
        visible={confirmDelete}
        title="Xóa lịch tập cá nhân?"
        message={`Bạn có chắc muốn xóa lịch "${plan?.title || ""}"? Lịch sử các buổi tập đã hoàn thành vẫn được giữ nguyên.`}
        confirmLabel="Xóa lịch tập"
        busy={action.busy}
        error={action.error}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() =>
          action.run(async () => {
            if (!plan) return;
            await userApi.deleteCustomPlan(plan.planId);
            setConfirmDelete(false);
            showToast("Đã xóa lịch tập cá nhân.", "success");
            router.replace("/plans");
          })
        }
      />
    </SafeAreaView>
  );
}
