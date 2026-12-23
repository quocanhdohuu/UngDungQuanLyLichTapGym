import { DataState } from "@/components/common/data-state";
import { categoriesFor, MuscleCategory, muscleCategories, normalizeSearch } from "@/components/common/muscle-map";
import { Button, Confirm, Field, Page, ui, useAction } from "@/components/common/flow-ui";
import { showToast } from "@/components/common/toast";
import { useApiData } from "@/hooks/use-api-data";
import { CustomPlan, Level, levelLabel, userApi } from "@/services/user-api";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

type DraftExercise = { exerciseId: number; name: string; sets: string; reps: string; restTime: string };
type DraftDay = { dayName: string; weekDay: number; exercises: DraftExercise[] };

const DIFF_LABELS: Record<string, string> = {
  EASY: "Beginner",
  MEDIUM: "Intermediate",
  HARD: "Advanced",
};

export default function CreatePlanScreen() {
  const { editPlanId } = useLocalSearchParams<{ editPlanId?: string }>();
  const isEditMode = Boolean(editPlanId && Number(editPlanId) > 0);
  const library = useApiData(userApi.library);
  const action = useAction();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [level, setLevel] = useState<Level>("BEGINNER");
  const [weeks, setWeeks] = useState("8");
  const [days, setDays] = useState<DraftDay[]>([{ dayName: "Ngày 1", weekDay: 1, exercises: [] }]);

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;
    userApi
      .activePlan()
      .then((plan) => {
        if (!active || !plan || plan.planId !== Number(editPlanId)) return;
        setTitle(plan.title || "");
        setDescription(plan.description || "");
        setLevel(plan.level || "BEGINNER");
        setWeeks(String(plan.durationWeeks || 8));
        if (plan.days?.length) {
          setDays(
            plan.days.map((d, idx) => ({
              dayName: d.dayName,
              weekDay: d.weekDay || Math.min(7, idx + 1),
              exercises: d.exercises.map((ex) => ({
                exerciseId: ex.exerciseId,
                name: ex.exerciseName,
                sets: String(ex.sets || 3),
                reps: String(ex.reps || 10),
                restTime: String(ex.restTime ?? 60),
              })),
            }))
          );
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [editPlanId, isEditMode]);
  const [picker, setPicker] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState<"Tất cả" | MuscleCategory>("Tất cả");
  const [confirm, setConfirm] = useState(false);
  const [deleteDayIndex, setDeleteDayIndex] = useState<number | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);

  const hasUnsavedInput =
    title.trim().length > 0 ||
    description.trim().length > 0 ||
    days.length > 1 ||
    days.some((d) => d.exercises.length > 0);

  const changeDay = (index: number, update: Partial<DraftDay>) =>
    setDays((current) => current.map((day, i) => (i === index ? { ...day, ...update } : day)));

  const changeExercise = (dayIndex: number, index: number, update: Partial<DraftExercise>) =>
    changeDay(dayIndex, {
      exercises: days[dayIndex].exercises.map((exercise, i) =>
        i === index ? { ...exercise, ...update } : exercise
      ),
    });

  const moveExercise = (dayIndex: number, index: number, delta: -1 | 1) => {
    const list = [...days[dayIndex].exercises];
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= list.length) return;
    [list[index], list[targetIndex]] = [list[targetIndex], list[index]];
    changeDay(dayIndex, { exercises: list });
  };

  const save = () =>
    action.run(async () => {
      const integer = (value: string, min: number, max: number) => {
        const number = Number(value);
        if (!value.trim() || !Number.isInteger(number) || number < min || number > max)
          throw new Error("Số tuần, hiệp, lần lặp và thời gian nghỉ phải là số nguyên trong giới hạn.");
        return number;
      };
      if (!title.trim()) throw new Error("Vui lòng nhập tên lịch.");
      if (new Set(days.map((day) => day.weekDay)).size !== days.length)
        throw new Error("Các ngày tập không được trùng thứ.");
      const plan: CustomPlan = {
        title: title.trim(),
        description: description.trim(),
        level,
        durationWeeks: integer(weeks, 1, 104),
        days: days.map((day) => {
          if (!day.dayName.trim() || !day.exercises.length)
            throw new Error("Mỗi ngày cần có tên và ít nhất một bài tập.");
          return {
            dayName: day.dayName.trim(),
            weekDay: day.weekDay,
            exercises: day.exercises.map((exercise) => ({
              exerciseId: exercise.exerciseId,
              sets: integer(exercise.sets, 1, 100),
              reps: integer(exercise.reps, 1, 1000),
              restTime: integer(exercise.restTime, 0, 3600),
            })),
          };
        }),
      };
      if (isEditMode) {
        await userApi.updateCustomPlan(Number(editPlanId), plan);
        setConfirm(false);
        showToast("Đã cập nhật lịch tập cá nhân!", "success");
        router.replace("/plans");
        return;
      }
      await userApi.createCustomPlan(plan);
      setConfirm(false);
      showToast("Đã tạo và áp dụng lịch tập mới!", "success");
      router.replace("/plans");
    });

  const handleBack = () => {
    if (hasUnsavedInput) {
      setConfirmExit(true);
    } else if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/plans");
    }
  };

  const pickerDay = picker != null ? days[picker] : null;
  const filteredLibrary = (library.data || []).filter((exercise) => {
    const groups = categoriesFor(exercise.primaryMuscles);
    const matchMuscle = muscleFilter === "Tất cả" || groups.includes(muscleFilter);
    const matchQuery = normalizeSearch(
      `${exercise.name} ${exercise.primaryMuscles || ""} ${exercise.equipment || ""}`
    ).includes(normalizeSearch(search.trim()));
    return matchMuscle && matchQuery;
  });

  return (
    <Page title={isEditMode ? "Sửa lịch cá nhân" : "Tạo lịch cá nhân"} onBack={handleBack}>
      <View pointerEvents={action.busy ? "none" : "auto"} style={{ gap: 16 }}>
        <Field label="Tên chương trình" value={title} onChangeText={setTitle} maxLength={150} placeholder="Ví dụ: Push / Pull / Legs" />
        <Field label="Mô tả" value={description} onChangeText={setDescription} multiline maxLength={5000} placeholder="Mục tiêu và ghi chú cho lịch tập..." />
        <Field label="Số tuần (1–104)" value={weeks} onChangeText={setWeeks} keyboardType="number-pad" />

        <View style={{ gap: 8 }}>
          <Text style={ui.muted}>Trình độ</Text>
          <View style={styles.pillRow}>
            {(["BEGINNER", "INTERMEDIATE", "ADVANCED"] as const).map((value) => {
              const active = level === value;
              return (
                <Pressable
                  key={value}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => setLevel(value)}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {levelLabel(value)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {days.map((day, dayIndex) => (
          <View key={dayIndex} style={ui.card}>
            <View style={styles.dayHeaderRow}>
              <Text style={styles.dayBadge}>NGÀY {dayIndex + 1}</Text>
              {days.length > 1 && (
                <Pressable
                  onPress={() => setDeleteDayIndex(dayIndex)}
                  hitSlop={8}
                  style={styles.deleteDayBtn}
                >
                  <Text style={styles.deleteDayText}>Xóa ngày</Text>
                </Pressable>
              )}
            </View>

            <Field
              label={"Tên buổi tập"}
              value={day.dayName}
              onChangeText={(dayName) => changeDay(dayIndex, { dayName })}
              maxLength={100}
            />

            <View style={{ gap: 6 }}>
              <Text style={ui.muted}>Thứ trong tuần</Text>
              <View style={styles.weekdayRow}>
                {[1, 2, 3, 4, 5, 6, 7].map((weekDay) => {
                  const active = weekDay === day.weekDay;
                  return (
                    <Pressable
                      key={weekDay}
                      onPress={() => changeDay(dayIndex, { weekDay })}
                      style={[styles.weekdayPill, active && styles.weekdayPillActive]}
                    >
                      <Text style={[styles.weekdayText, active && styles.weekdayTextActive]}>
                        {weekDay === 7 ? "CN" : `T${weekDay + 1}`}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {day.exercises.map((exercise, index) => (
              <View key={exercise.exerciseId} style={styles.exerciseBox}>
                <View style={styles.exerciseBoxTop}>
                  <Text style={[ui.heading, { flex: 1, fontSize: 15 }]}>
                    {index + 1}. {exercise.name}
                  </Text>
                  <View style={styles.moveRow}>
                    <Pressable
                      disabled={index === 0}
                      onPress={() => moveExercise(dayIndex, index, -1)}
                      style={[styles.iconActionBtn, index === 0 && { opacity: 0.35 }]}
                    >
                      <Text style={styles.iconActionText}>↑</Text>
                    </Pressable>
                    <Pressable
                      disabled={index === day.exercises.length - 1}
                      onPress={() => moveExercise(dayIndex, index, 1)}
                      style={[
                        styles.iconActionBtn,
                        index === day.exercises.length - 1 && { opacity: 0.35 },
                      ]}
                    >
                      <Text style={styles.iconActionText}>↓</Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        changeDay(dayIndex, {
                          exercises: day.exercises.filter((_, i) => i !== index),
                        })
                      }
                      style={[styles.iconActionBtn, styles.deleteExerciseBtn]}
                    >
                      <Text style={[styles.iconActionText, { color: "#FF9C9C" }]}>✕</Text>
                    </Pressable>
                  </View>
                </View>

                <View style={ui.row}>
                  <Field
                    label="Hiệp"
                    keyboardType="number-pad"
                    value={exercise.sets}
                    onChangeText={(sets) => changeExercise(dayIndex, index, { sets })}
                  />
                  <Field
                    label="Lần lặp"
                    keyboardType="number-pad"
                    value={exercise.reps}
                    onChangeText={(reps) => changeExercise(dayIndex, index, { reps })}
                  />
                  <Field
                    label="Nghỉ (s)"
                    keyboardType="number-pad"
                    value={exercise.restTime}
                    onChangeText={(restTime) => changeExercise(dayIndex, index, { restTime })}
                  />
                </View>
              </View>
            ))}

            <Button
              title={
                day.exercises.length
                  ? `+ Thêm / Chọn bài tập (${day.exercises.length})`
                  : "+ Thêm bài tập"
              }
              secondary
              disabled={day.exercises.length >= 30}
              onPress={() => {
                setPicker(dayIndex);
                setSearch("");
                setMuscleFilter("Tất cả");
              }}
            />
          </View>
        ))}

        <Button
          title="+ Thêm ngày tập"
          secondary
          disabled={days.length >= 7}
          onPress={() =>
            setDays([
              ...days,
              {
                dayName: "Ngày " + (days.length + 1),
                weekDay:
                  [1, 2, 3, 4, 5, 6, 7].find((value) => !days.some((day) => day.weekDay === value)) ||
                  1,
                exercises: [],
              },
            ])
          }
        />
        <Button
          title={isEditMode ? "LƯU THAY ĐỔI LỊCH TẬP" : "LƯU VÀ ÁP DỤNG LỊCH"}
          disabled={action.busy}
          onPress={() => {
            action.setError(null);
            setConfirm(true);
          }}
        />
      </View>

      <Confirm
        visible={confirm}
        title={isEditMode ? "Lưu thay đổi lịch tập?" : "Tạo và áp dụng lịch?"}
        message={
          isEditMode
            ? "Các thay đổi về ngày tập và bài tập sẽ được cập nhật ngay vào lịch hiện tại."
            : "Lịch mới sẽ thay thế lịch đang hoạt động. Lịch sử các buổi tập được giữ lại."
        }
        busy={action.busy}
        error={action.error}
        onClose={() => setConfirm(false)}
        onConfirm={save}
      />

      <Confirm
        visible={deleteDayIndex !== null}
        title="Xóa ngày tập này?"
        message={
          deleteDayIndex !== null
            ? `Ngày "${days[deleteDayIndex]?.dayName}" và các bài tập bên trong sẽ bị xóa khỏi lịch nháp.`
            : ""
        }
        confirmLabel="Xóa ngày tập"
        busy={false}
        onClose={() => setDeleteDayIndex(null)}
        onConfirm={() => {
          if (deleteDayIndex !== null) {
            setDays((prev) => prev.filter((_, i) => i !== deleteDayIndex));
          }
          setDeleteDayIndex(null);
        }}
      />

      <Confirm
        visible={confirmExit}
        title="Thoát khi chưa lưu?"
        message="Lịch tập bạn đang tạo chưa được lưu. Bạn có chắc muốn quay lại và bỏ bản nháp này không?"
        confirmLabel="Thoát & bỏ nháp"
        busy={false}
        onClose={() => setConfirmExit(false)}
        onConfirm={() => {
          setConfirmExit(false);
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/plans");
          }
        }}
      />

      <Modal visible={picker != null} animationType="slide" onRequestClose={() => setPicker(null)}>
        <Page title={`Chọn bài tập${pickerDay ? ` • ${pickerDay.dayName}` : ""}`} onBack={() => setPicker(null)}>
          <View style={styles.pickerTopBar}>
            <Text style={ui.accent}>
              Đã chọn {pickerDay?.exercises.length ?? 0} bài cho ngày này
            </Text>
            <Pressable style={styles.doneBtn} onPress={() => setPicker(null)}>
              <Text style={styles.doneBtnText}>Xong</Text>
            </Pressable>
          </View>

          <Field
            label="Tìm bài tập"
            value={search}
            onChangeText={setSearch}
            placeholder="Nhập tên bài, nhóm cơ hoặc dụng cụ..."
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 4 }}
          >
            {(["Tất cả", ...muscleCategories] as const).map((cat) => {
              const active = muscleFilter === cat;
              return (
                <Pressable
                  key={cat}
                  style={[styles.filterPill, active && styles.filterPillActive]}
                  onPress={() => setMuscleFilter(cat)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>{cat}</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <DataState {...library} retry={library.refresh} empty={!library.data?.length && "Chưa có bài tập"} />

          {filteredLibrary.map((exercise) => {
            const selected =
              picker != null &&
              days[picker]?.exercises.some((item) => item.exerciseId === exercise.exerciseId);
            return (
              <Pressable
                key={exercise.exerciseId}
                onPress={() => {
                  if (picker == null) return;
                  if (selected) {
                    changeDay(picker, {
                      exercises: days[picker].exercises.filter(
                        (item) => item.exerciseId !== exercise.exerciseId
                      ),
                    });
                  } else {
                    if (days[picker].exercises.length >= 30) return;
                    changeDay(picker, {
                      exercises: [
                        ...days[picker].exercises,
                        {
                          exerciseId: exercise.exerciseId,
                          name: exercise.name,
                          sets: "3",
                          reps: "10",
                          restTime: "60",
                        },
                      ],
                    });
                  }
                }}
                style={[styles.pickerCard, selected && styles.pickerCardSelected]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.pickerName}>{exercise.name}</Text>
                  <Text style={styles.pickerMeta}>
                    {[
                      exercise.primaryMuscles || "Chưa phân nhóm",
                      exercise.equipment || "Không dụng cụ",
                      DIFF_LABELS[exercise.difficulty] || exercise.difficulty,
                    ].join(" • ")}
                  </Text>
                </View>
                <View style={[styles.pickerCheck, selected && styles.pickerCheckActive]}>
                  <Text style={[styles.pickerCheckText, selected && { color: "#0D1508" }]}>
                    {selected ? "✓ Đã thêm" : "+ Thêm"}
                  </Text>
                </View>
              </Pressable>
            );
          })}
        </Page>
      </Modal>
    </Page>
  );
}

const styles = StyleSheet.create({
  pillRow: {
    flexDirection: "row",
    gap: 8,
  },
  pill: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: "#252D28",
    borderWidth: 1,
    borderColor: "#303A33",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  pillActive: {
    backgroundColor: "#8CFF2E",
    borderColor: "#8CFF2E",
  },
  pillText: {
    color: "#ABB5AA",
    fontSize: 12,
    fontWeight: "800",
  },
  pillTextActive: {
    color: "#10200C",
    fontWeight: "900",
  },
  dayHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dayBadge: {
    color: "#8CFF2E",
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  deleteDayBtn: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    backgroundColor: "#341C1E",
  },
  deleteDayText: {
    color: "#FF9C9C",
    fontSize: 11,
    fontWeight: "800",
  },
  weekdayRow: {
    flexDirection: "row",
    gap: 6,
  },
  weekdayPill: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    backgroundColor: "#252D28",
    borderWidth: 1,
    borderColor: "#303A33",
    alignItems: "center",
    justifyContent: "center",
  },
  weekdayPillActive: {
    backgroundColor: "#8CFF2E",
    borderColor: "#8CFF2E",
  },
  weekdayText: {
    color: "#ABB5AA",
    fontSize: 12,
    fontWeight: "800",
  },
  weekdayTextActive: {
    color: "#10200C",
    fontWeight: "900",
  },
  exerciseBox: {
    backgroundColor: "#141819",
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: "#2B3430",
    gap: 10,
  },
  exerciseBoxTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  moveRow: {
    flexDirection: "row",
    gap: 6,
  },
  iconActionBtn: {
    width: 30,
    height: 30,
    borderRadius: 8,
    backgroundColor: "#252D28",
    alignItems: "center",
    justifyContent: "center",
  },
  deleteExerciseBtn: {
    backgroundColor: "#341C1E",
  },
  iconActionText: {
    color: "#EEF0ED",
    fontSize: 13,
    fontWeight: "900",
  },
  pickerTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  doneBtn: {
    backgroundColor: "#8CFF2E",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 10,
  },
  doneBtnText: {
    color: "#0D1508",
    fontSize: 13,
    fontWeight: "900",
  },
  filterPill: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 15,
    backgroundColor: "#202628",
    borderWidth: 1,
    borderColor: "#303A33",
  },
  filterPillActive: {
    backgroundColor: "#8CFF2E",
    borderColor: "#8CFF2E",
  },
  filterText: {
    color: "#ABB5AA",
    fontSize: 12,
    fontWeight: "700",
  },
  filterTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  pickerCard: {
    backgroundColor: "#1B1F20",
    borderRadius: 12,
    padding: 13,
    borderWidth: 1,
    borderColor: "#2A3133",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  pickerCardSelected: {
    borderColor: "#8CFF2E",
    backgroundColor: "#162115",
  },
  pickerName: {
    color: "#EEF0ED",
    fontSize: 14,
    fontWeight: "800",
  },
  pickerMeta: {
    color: "#ABB5AA",
    fontSize: 12,
    marginTop: 3,
  },
  pickerCheck: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: "#252D28",
  },
  pickerCheckActive: {
    backgroundColor: "#8CFF2E",
  },
  pickerCheckText: {
    color: "#8CFF2E",
    fontSize: 12,
    fontWeight: "800",
  },
});
