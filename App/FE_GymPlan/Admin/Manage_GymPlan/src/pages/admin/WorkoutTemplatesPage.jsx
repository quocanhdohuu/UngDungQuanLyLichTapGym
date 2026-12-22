import {
  AdminIcon,
  AdminSearchInput,
  AdminFilterSelect,
} from "../../components/admin/AdminControls";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import { useEffect, useMemo, useState } from "react";

import { API_ROOT_URL } from "../../utils/api";
import { getAdminAuth } from "../../utils/auth";

const API_BASE_URL = API_ROOT_URL;
const DEFAULT_ADMIN_ID = 2;
const LEVELS = ["BEGINNER", "INTERMEDIATE", "ADVANCED"];
const WEEK_DAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ nhật"];

const GOAL_OPTIONS = [
  { value: "MUSCLE_GAIN", label: "Tăng cơ" },
  { value: "FAT_LOSS", label: "Giảm mỡ" },
  { value: "STRENGTH", label: "Tăng sức mạnh" },
  { value: "GENERAL_FITNESS", label: "Cải thiện thể lực / Sức khỏe" },
];

const normalizeGoalValue = (goal) => {
  if (!goal) return "MUSCLE_GAIN";
  const upper = String(goal).trim().toUpperCase();
  if (upper === "MUSCLE_GAIN" || /T[AĂ]NG\s*C[OƠ]/i.test(upper)) return "MUSCLE_GAIN";
  if (upper === "FAT_LOSS" || /GI[AẢ]M\s*M[OỠ]|GIAM\s*CAN/i.test(upper)) return "FAT_LOSS";
  if (upper === "STRENGTH" || /S[UỨ]C\s*M[AẠ]NH/i.test(upper)) return "STRENGTH";
  if (upper === "GENERAL_FITNESS" || /TH[EỂ]\s*L[UỰ]C|S[UỨ]C\s*KH[OỎ]E|FITNESS/i.test(upper)) return "GENERAL_FITNESS";
  return upper;
};

const getGoalClass = (goal) => {
  const norm = normalizeGoalValue(goal);
  switch (norm) {
    case "MUSCLE_GAIN": return "muscle-gain";
    case "FAT_LOSS": return "fat-loss";
    case "STRENGTH": return "strength";
    case "GENERAL_FITNESS": return "general-fitness";
    default: return "";
  }
};

const getGoalLabel = (goal) => {
  if (!goal) return "Chưa thiết lập";
  const norm = normalizeGoalValue(goal);
  const found = GOAL_OPTIONS.find((g) => g.value === norm);
  return found ? found.label : goal;
};

const emptyPlanForm = {
  title: "",
  description: "",
  level: "BEGINNER",
  goal: "MUSCLE_GAIN",
  isTemplate: true,
  durationWeeks: "",
};
const emptyDayForm = { dayName: "", weekDay: "" };
const emptyExerciseForm = { exerciseId: "", sets: 3, reps: 10, restTime: 60 };

const getErrorMessage = async (response) => {
  try {
    const data = await response.json();
    return data.message || "Request thất bại";
  } catch {
    return `Request thất bại (${response.status})`;
  }
};

const request = async (path, options = {}) => {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  if (!response.ok) throw new Error(await getErrorMessage(response));
  return response.json();
};

const getExercisePreviewMedia = (media = []) => {
  const sortedMedia = [...media]
    .filter((item) => item?.mediaUrl)
    .sort(
      (a, b) =>
        Number(a.sortOrder) - Number(b.sortOrder) ||
        Number(a.mediaId) - Number(b.mediaId),
    );
  return (
    sortedMedia.find((item) => item.mediaType === "IMAGE") ||
    sortedMedia.find((item) => item.mediaType === "VIDEO") ||
    null
  );
};

function ExercisePreview({ media }) {
  const [failed, setFailed] = useState(false);
  const previewMedia = getExercisePreviewMedia(media);

  if (!previewMedia || failed) return <span className="workout-thumb" />;

  if (previewMedia.mediaType === "VIDEO") {
    return (
      <video
        className="workout-thumb"
        src={previewMedia.mediaUrl}
        muted
        preload="metadata"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <img
      className="workout-thumb"
      src={previewMedia.mediaUrl}
      alt=""
      onError={() => setFailed(true)}
    />
  );
}

function Modal({ title, children, onClose }) {
  return (
    <div className="admin-modal-backdrop" onMouseDown={onClose}>
      <div
        className="admin-modal"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="admin-modal-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="admin-button admin-button--icon"
            aria-label="Đóng"
            onClick={onClose}
          >
            <AdminIcon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function DayCard({
  day,
  onEditDay,
  onDeleteDay,
  onAddExercise,
  onEditExercise,
  onDeleteExercise,
}) {
  const [collapsed, setCollapsed] = useState(false);
  const exercises = [...(day.exercises || [])].sort(
    (a, b) => Number(a.exerciseOrder) - Number(b.exerciseOrder),
  );
  return (
    <section
      className={`admin-card admin-card--flush workout-day-card ${collapsed ? "collapsed" : ""}`}
    >
      <div className="workout-day-header">
        <span className="workout-grip">
          <AdminIcon name="grip" />
        </span>
        <span className="admin-badge admin-badge--primary">
          DAY {day.dayOrder}
        </span>
        <strong>{day.dayName}</strong>
        <span className="workout-day-meta">
          {day.weekDay == null ? "Chưa xếp thứ" : WEEK_DAYS[Number(day.weekDay) - 1]} • {exercises.length} bài tập
        </span>
        <button
          type="button"
          className="admin-button admin-button--ghost"
          onClick={() => onEditDay(day)}
        >
          Sửa
        </button>
        <button
          type="button"
          className="admin-button admin-button--danger"
          onClick={() => onDeleteDay(day)}
        >
          Xóa
        </button>
        <button
          type="button"
          className="admin-button admin-button--icon"
          aria-label="Thu gọn"
          onClick={() => setCollapsed((value) => !value)}
        >
          <AdminIcon name="chevron" />
        </button>
      </div>
      {!collapsed && (
        <>
          <div className="workout-exercise-list">
            {exercises.map((exercise) => (
              <div className="workout-exercise-row" key={exercise.configId}>
                <span className="workout-row-grip">
                  <AdminIcon name="grip" />
                </span>
                <ExercisePreview media={exercise.media} />
                <div className="workout-exercise-name">
                  <strong>{exercise.exerciseName}</strong>
                  <span>
                    {exercise.sets} hiệp × {exercise.reps} reps <i>•</i> Nghỉ{" "}
                    {exercise.restTime}s
                  </span>
                </div>
                <button
                  type="button"
                  className="admin-button admin-button--ghost"
                  onClick={() => onEditExercise(exercise)}
                >
                  Sửa
                </button>
                <button
                  type="button"
                  className="admin-button admin-button--danger"
                  onClick={() => onDeleteExercise(exercise)}
                >
                  Xóa
                </button>
              </div>
            ))}
            {exercises.length === 0 && (
              <div className="admin-empty">Chưa có bài tập trong ngày này.</div>
            )}
          </div>
          <button
            type="button"
            className="admin-button admin-button--secondary workout-add-exercise"
            onClick={() => onAddExercise(day)}
          >
            <AdminIcon name="plus" /> Thêm bài tập vào DAY {day.dayOrder}
          </button>
        </>
      )}
    </section>
  );
}

const WorkoutTemplatesPage = () => {
  const [templates, setTemplates] = useState([]);
  const [selectedPlanId, setSelectedPlanId] = useState(null);
  const [planDetail, setPlanDetail] = useState(null);
  const [exercises, setExercises] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [levelFilter, setLevelFilter] = useState("ALL");
  const [goalFilter, setGoalFilter] = useState("ALL");
  const [daysFilter, setDaysFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [modal, setModal] = useState(null);
  const [form, setForm] = useState(emptyPlanForm);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  const loadTemplates = async (preferredId = selectedPlanId) => {
    const data = await request("/workoutplans/templates");
    const list = Array.isArray(data) ? data : [];
    setTemplates(list);
    if (
      preferredId &&
      list.some((item) => Number(item.planId) === Number(preferredId))
    ) {
      const nextId = Number(preferredId);
      setSelectedPlanId(nextId);
      return nextId;
    }
    if (list.length > 0) {
      const firstId = Number(list[0].planId);
      setSelectedPlanId(firstId);
      return firstId;
    }
    setSelectedPlanId(null);
    setPlanDetail(null);
    return null;
  };

  const loadDetail = async (planId) => {
    if (!planId) return;
    setDetailLoading(true);
    setError("");
    try {
      setPlanDetail(await request(`/workoutplans/${planId}/detail`));
    } catch (requestError) {
      setError(requestError.message);
      setPlanDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  useEffect(() => {
    let mounted = true;
    Promise.all([
      request("/workoutplans/templates"),
      request("/api/exercises/summary"),
    ])
      .then(([templateData, exerciseData]) => {
        if (mounted) {
          const nextTemplates = Array.isArray(templateData) ? templateData : [];
          setTemplates(nextTemplates);
          setExercises(Array.isArray(exerciseData) ? exerciseData : []);
          if (nextTemplates.length > 0) {
            const firstPlanId = Number(nextTemplates[0].planId);
            setSelectedPlanId(firstPlanId);
            loadDetail(firstPlanId);
          }
        }
      })
      .catch((requestError) => {
        if (mounted) setError(requestError.message);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const filteredTemplates = useMemo(
    () =>
      templates.filter((template) => {
        const query = searchTerm.trim().toLowerCase();
        const goalLabel = getGoalLabel(template.goal);
        const matchesSearch =
          !query ||
          `${template.title || ""} ${template.description || ""} ${goalLabel}`
            .toLowerCase()
            .includes(query);
        const totalDays = Number(template.totalDays || 0);
        const matchesDays =
          daysFilter === "ALL" ||
          (daysFilter === "1-2" && totalDays >= 1 && totalDays <= 2) ||
          (daysFilter === "3-4" && totalDays >= 3 && totalDays <= 4) ||
          (daysFilter === "5-6" && totalDays >= 5 && totalDays <= 6) ||
          (daysFilter === "7" && totalDays === 7);
        const matchesLevel =
          levelFilter === "ALL" || template.level === levelFilter;
        const matchesGoal =
          goalFilter === "ALL" ||
          normalizeGoalValue(template.goal) === goalFilter;
        return (
          matchesSearch &&
          matchesLevel &&
          matchesGoal &&
          matchesDays
        );
      }),
    [templates, searchTerm, levelFilter, goalFilter, daysFilter],
  );

  const refreshCurrent = async (message, refreshTemplates = false) => {
    let targetId = selectedPlanId;
    if (refreshTemplates) {
      targetId = await loadTemplates(selectedPlanId);
    }
    if (targetId) {
      await loadDetail(targetId);
    }
    setNotice(message);
    setModal(null);
    setSaving(false);
  };

  const handleDeletePlan = async () => {
    if (!selectedPlanId) return;
    setSaving(true);
    setFormError("");
    try {
      await request(`/workoutplans/${selectedPlanId}`, { method: "DELETE" });
      const nextId = await loadTemplates(null);
      if (nextId) {
        await loadDetail(nextId);
      }
      setNotice("Đã xóa chương trình.");
      setModal(null);
    } catch (requestError) {
      setFormError(requestError.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteExercise = async () => {
    if (!form?.configId) return;
    setSaving(true);
    setFormError("");
    try {
      await request(`/exerciseconfigs/${form.configId}`, { method: "DELETE" });
      await refreshCurrent("Đã xóa bài tập khỏi ngày tập.");
    } catch (requestError) {
      setFormError(requestError.message);
      setSaving(false);
    }
  };

  const handleDeleteWorkoutDay = async () => {
    if (!form?.dayId) return;
    setSaving(true);
    setFormError("");
    try {
      await request(`/workoutdays/${form.dayId}`, { method: "DELETE" });
      await refreshCurrent("Đã xóa ngày tập.", true);
    } catch (requestError) {
      setFormError(requestError.message);
      setSaving(false);
    }
  };

  const openPlanForm = (mode) => {
    setModal(mode);
    setForm(
      mode === "edit"
        ? {
            title: planDetail.title || "",
            description: planDetail.description || "",
            level: planDetail.level || "BEGINNER",
            goal: normalizeGoalValue(planDetail.goal),
            isTemplate: Boolean(planDetail.isTemplate),
            durationWeeks: planDetail.durationWeeks ?? "",
          }
        : emptyPlanForm,
    );
    setFormError("");
  };
  const updateForm = (key, value) =>
    setForm((current) => ({ ...current, [key]: value }));
  const submitPlan = async (event) => {
    event.preventDefault();
    setFormError("");
    if (!form.title.trim())
      return setFormError("Tên chương trình không được để trống");
    const durationWeeks = Number(form.durationWeeks);
    if (!Number.isInteger(durationWeeks) || durationWeeks <= 0 || durationWeeks > 2147483647)
      return setFormError("Số tuần của chương trình phải là số nguyên lớn hơn 0");
    setSaving(true);
    try {
      const adminId = Number(getAdminAuth()?.accountId) || DEFAULT_ADMIN_ID;
      const result = await request(
        modal === "create"
          ? "/workoutplans/procedure"
          : `/workoutplans/${selectedPlanId}/procedure`,
        {
          method: modal === "create" ? "POST" : "PUT",
          body: JSON.stringify({
            ...form,
            durationWeeks,
            goal: form.goal || "MUSCLE_GAIN",
            ...(modal === "create" ? { creatorId: adminId } : {}),
          }),
        },
      );
      const newId = Number(result.data?.planId || selectedPlanId);
      const activeId = await loadTemplates(newId);
      if (activeId) {
        await loadDetail(activeId);
      }
      setNotice(
        modal === "create"
          ? form.isTemplate
            ? "Đã tạo chương trình."
            : "Đã tạo chương trình (không hiển thị trong thư viện mẫu)."
          : form.isTemplate
            ? "Đã cập nhật chương trình."
            : "Đã cập nhật và bỏ khỏi thư viện giáo án mẫu.",
      );
      setModal(null);
      setSaving(false);
    } catch (requestError) {
      setFormError(requestError.message);
      setSaving(false);
    }
  };

  const submitAction = async (
    event,
    path,
    payload,
    successMessage,
    refreshTemplates = false,
    method = "POST",
  ) => {
    event.preventDefault();
    setFormError("");
    setSaving(true);
    try {
      await request(path, { method, body: JSON.stringify(payload) });
      await refreshCurrent(successMessage, refreshTemplates);
    } catch (requestError) {
      setFormError(requestError.message);
      setSaving(false);
    }
  };
  const submitDay = (event) => {
    event.preventDefault();
    const weekDay = form.weekDay === "" || form.weekDay == null ? null : Number(form.weekDay);
    if (!form.dayName?.trim()) return setFormError("Tên ngày tập không được để trống");
    if (weekDay !== null && (!Number.isInteger(weekDay) || weekDay < 1 || weekDay > 7))
      return setFormError("Ngày trong tuần phải từ 1 đến 7 hoặc để trống");
    const adding = modal === "add-day";
    return submitAction(
      event,
      adding ? `/workoutdays/plan/${selectedPlanId}` : `/workoutdays/${form.dayId}/procedure`,
      { dayName: form.dayName.trim(), weekDay },
      adding ? "Đã thêm ngày tập." : "Đã cập nhật ngày tập.",
      adding,
      adding ? "POST" : "PUT",
    );
  };
  const submitExercise = (event) => {
    event.preventDefault();
    const sets = Number(form.sets);
    const reps = Number(form.reps);
    const restTime =
      form.restTime === "" || form.restTime == null ? 0 : Number(form.restTime);
    if (
      modal === "add-exercise" &&
      (!form.exerciseId || Number(form.exerciseId) <= 0)
    ) {
      return setFormError("Vui lòng chọn bài tập");
    }
    if (!Number.isInteger(sets) || sets <= 0) {
      return setFormError("Số hiệp (Sets) phải là số nguyên lớn hơn 0");
    }
    if (!Number.isInteger(reps) || reps <= 0) {
      return setFormError("Số lần lặp (Reps) phải là số nguyên lớn hơn 0");
    }
    if (!Number.isInteger(restTime) || restTime < 0) {
      return setFormError("Thời gian nghỉ phải là số nguyên không âm");
    }
    return modal === "add-exercise"
      ? submitAction(
          event,
          `/exerciseconfigs/day/${form.dayId}`,
          {
            exerciseId: Number(form.exerciseId),
            sets,
            reps,
            restTime,
          },
          "Đã thêm bài tập.",
        )
      : submitAction(
          event,
          `/exerciseconfigs/${form.configId}`,
          {
            sets,
            reps,
            restTime,
          },
          "Đã cập nhật cấu hình bài tập.",
          false,
          "PUT",
        );
  };
  const formField = (label, key, type = "text") => (
    <label className="admin-form-field">
      {label}
      <input
        type={type}
        value={form[key]}
        onChange={(event) => updateForm(key, event.target.value)}
        required={key !== "description"}
        maxLength={key === "title" ? 150 : undefined}
      />
    </label>
  );

  return (
    <div className="admin-page workout-page">
      <AdminPageHeader
        eyebrow="Lịch tập"
        title="Quản lý lịch tập"
        description="Thiết kế, xây dựng và phân phối giáo án tập luyện chuẩn khoa học cho hội viên GYMFORLIFE."
        actions={
          <button
            type="button"
            className="admin-button admin-button--primary"
            onClick={() => openPlanForm("create")}
          >
            <AdminIcon name="plus" /> Tạo chương trình mới
          </button>
        }
      />
      <div className="admin-filter-bar">
        <AdminSearchInput
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          placeholder="Tìm giáo án theo tên, nhóm cơ, mục tiêu..."
        />
        <AdminFilterSelect
          label="Mục tiêu"
          value={goalFilter}
          onChange={(event) => setGoalFilter(event.target.value)}
        >
          <option value="ALL">Tất cả mục tiêu</option>
          {GOAL_OPTIONS.map((goal) => (
            <option key={goal.value} value={goal.value}>
              {goal.label}
            </option>
          ))}
        </AdminFilterSelect>
        <AdminFilterSelect
          label="Trình độ"
          value={levelFilter}
          onChange={(event) => setLevelFilter(event.target.value)}
        >
          <option value="ALL">Tất cả</option>
          {LEVELS.map((level) => (
            <option key={level} value={level}>
              {level}
            </option>
          ))}
        </AdminFilterSelect>
        <AdminFilterSelect
          label="Số buổi"
          value={daysFilter}
          onChange={(event) => setDaysFilter(event.target.value)}
        >
          <option value="ALL">Tất cả</option>
          <option value="1-2">1 - 2 buổi</option>
          <option value="3-4">3 - 4 buổi</option>
          <option value="5-6">5 - 6 buổi</option>
          <option value="7">7 buổi</option>
        </AdminFilterSelect>
      </div>
      {error && <div className="admin-form-error">{error}</div>}
      <div className="workout-builder-grid">
        <div className="workout-left-column">
          <section className="admin-card admin-card--flush workout-library">
            <div className="workout-card-title">
              <strong>THƯ VIỆN GIÁO ÁN MẪU ({filteredTemplates.length})</strong>
              <AdminIcon name="filter" />
            </div>
            <div className="workout-program-list">
              {loading ? (
                <div className="admin-empty">Đang tải giáo án...</div>
              ) : filteredTemplates.length === 0 ? (
                <div className="admin-empty">Không có giáo án phù hợp.</div>
              ) : (
                filteredTemplates.map((template) => (
                  <button
                    type="button"
                    className={`workout-program ${Number(template.planId) === Number(selectedPlanId) ? "selected" : ""}`}
                    key={template.planId}
                    onClick={() => {
                      const planId = Number(template.planId);
                      setSelectedPlanId(planId);
                      loadDetail(planId);
                    }}
                  >
                    <div className="workout-program-top">
                      <strong>{template.title}</strong>
                      <span className={`admin-badge admin-badge--goal ${getGoalClass(template.goal)}`}>
                        {getGoalLabel(template.goal)}
                      </span>
                      <span className="admin-badge">{template.level}</span>
                    </div>
                    <small>{template.totalDays || 0} ngày tập • {template.durationWeeks ?? "—"} tuần</small>
                  </button>
                ))
              )}
            </div>
          </section>
          {planDetail && (
            <section className="admin-card workout-detail">
              <div className="workout-detail-heading">
                <strong>CHI TIẾT GIÁO ÁN ĐANG SỬA</strong>
                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className="admin-button admin-button--icon"
                    aria-label="Sửa chương trình"
                    onClick={() => openPlanForm("edit")}
                  >
                    <AdminIcon name="edit" />
                  </button>
                  <button
                    type="button"
                    className="admin-button admin-button--danger"
                    style={{ padding: "6px 10px", fontSize: "12px" }}
                    onClick={() => {
                      setModal("delete-plan");
                      setFormError("");
                    }}
                  >
                    Xóa
                  </button>
                </div>
              </div>
              <h2>{planDetail.title}</h2>
              <div style={{ display: "flex", gap: "8px", margin: "6px 0 10px", flexWrap: "wrap" }}>
                <span className={`admin-badge admin-badge--goal ${getGoalClass(planDetail.goal)}`}>
                  {getGoalLabel(planDetail.goal)}
                </span>
                <span className="admin-badge">{planDetail.level}</span>
              </div>
              <small>Plan ID: {planDetail.planId} • {planDetail.durationWeeks ?? "—"} tuần</small>
              <div className="workout-detail-stats">
                <div>
                  Mục tiêu<strong>{getGoalLabel(planDetail.goal)}</strong>
                </div>
                <div>
                  Độ khó<strong>{planDetail.level}</strong>
                </div>
                <div>
                  Tần suất<strong>{planDetail.totalDays || 0} ngày tập</strong>
                </div>
              </div>
              <h3>MÔ TẢ</h3>
              <p>{planDetail.description || "Chưa có mô tả."}</p>
            </section>
          )}
        </div>
        <div className="workout-right-column">
          <section className="admin-card workout-structure">
            <div>
              <h2>Cấu trúc tuần tập luyện</h2>
              <p>Danh sách ngày tập và bài tập từ dữ liệu giáo án.</p>
            </div>
            <span className="workout-cycle">
              <b>{planDetail?.totalDays || 0} Ngày</b>
            </span>
            <button
              type="button"
              className="admin-button admin-button--secondary"
              disabled={!selectedPlanId}
              onClick={() => {
                setModal("add-day");
                setForm(emptyDayForm);
                setFormError("");
              }}
            >
              <AdminIcon name="plus" /> Thêm ngày tập
            </button>
          </section>
          {detailLoading ? (
            <div className="admin-empty">Đang tải chi tiết...</div>
          ) : !planDetail ? (
            <div className="admin-empty">Chọn một giáo án để xem cấu trúc.</div>
          ) : planDetail.days?.length ? (
            [...planDetail.days]
              .sort((a, b) => Number(a.dayOrder) - Number(b.dayOrder))
              .map((day) => (
                <DayCard
                  key={day.dayId}
                  day={day}
                  onEditDay={(value) => {
                    setModal("edit-day");
                    setForm(value);
                    setFormError("");
                  }}
                  onDeleteDay={(value) => {
                    setModal("delete-day");
                    setForm(value);
                    setFormError("");
                  }}
                  onAddExercise={(value) => {
                    setModal("add-exercise");
                    setForm({ ...emptyExerciseForm, dayId: value.dayId });
                    setFormError("");
                  }}
                  onEditExercise={(value) => {
                    setModal("edit-exercise");
                    setForm(value);
                    setFormError("");
                  }}
                  onDeleteExercise={(value) => {
                    setModal("delete-exercise");
                    setForm(value);
                    setFormError("");
                  }}
                />
              ))
          ) : (
            <div className="admin-empty">Plan chưa có ngày tập.</div>
          )}
        </div>
      </div>
      {notice && <div className="exercise-notice">{notice}</div>}
      {modal === "create" || modal === "edit" ? (
        <Modal
          title={
            modal === "create" ? "Tạo chương trình mới" : "Sửa chương trình"
          }
          onClose={() => setModal(null)}
        >
          <form onSubmit={submitPlan}>
            {formField("Tên chương trình", "title")}
            {formField("Mô tả", "description")}
            <label className="admin-form-field">
              Số tuần của chương trình
              <input
                type="number"
                min="1"
                max="2147483647"
                step="1"
                value={form.durationWeeks}
                onChange={(event) => updateForm("durationWeeks", event.target.value)}
                required
              />
            </label>
            <label className="admin-form-field">
              Trình độ
              <select
                value={form.level}
                onChange={(event) => updateForm("level", event.target.value)}
              >
                {LEVELS.map((level) => (
                  <option key={level}>{level}</option>
                ))}
              </select>
            </label>
            <label className="admin-form-field">
              Mục tiêu
              <select
                value={form.goal || "MUSCLE_GAIN"}
                onChange={(event) => updateForm("goal", event.target.value)}
              >
                {GOAL_OPTIONS.map((g) => (
                  <option key={g.value} value={g.value}>
                    {g.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="admin-form-field">
              <span>Giáo án mẫu</span>
              <input
                type="checkbox"
                checked={form.isTemplate}
                onChange={(event) =>
                  updateForm("isTemplate", event.target.checked)
                }
              />
            </label>
            {formError && <div className="admin-form-error">{formError}</div>}
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() => setModal(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="admin-button admin-button--primary"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
      {modal === "add-day" || modal === "edit-day" ? (
        <Modal
          title={modal === "add-day" ? "Thêm ngày tập" : "Sửa ngày tập"}
          onClose={() => setModal(null)}
        >
          <form onSubmit={submitDay}>
            <label className="admin-form-field">
              Tên ngày tập
              <input
                value={form.dayName || ""}
                maxLength={100}
                onChange={(event) =>
                  setForm({ ...form, dayName: event.target.value })
                }
                required
              />
            </label>
            <label className="admin-form-field">
              Ngày trong tuần
              <select value={form.weekDay ?? ""} onChange={(event) => updateForm("weekDay", event.target.value)}>
                <option value="">Chưa xếp thứ</option>
                {WEEK_DAYS.map((label, index) => (
                  <option key={index + 1} value={index + 1}>{label}</option>
                ))}
              </select>
            </label>
            {formError && <div className="admin-form-error">{formError}</div>}
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() => setModal(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="admin-button admin-button--primary"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
      {modal === "add-exercise" || modal === "edit-exercise" ? (
        <Modal
          title={
            modal === "add-exercise" ? "Thêm bài tập" : "Sửa cấu hình bài tập"
          }
          onClose={() => setModal(null)}
        >
          <form onSubmit={submitExercise}>
            {modal === "add-exercise" && (
              <label className="admin-form-field">
                Bài tập
                <select
                  value={form.exerciseId}
                  onChange={(event) =>
                    setForm({ ...form, exerciseId: event.target.value })
                  }
                  required
                >
                  <option value="">Chọn bài tập</option>
                  {exercises.map((exercise) => (
                    <option
                      key={exercise.exerciseId}
                      value={exercise.exerciseId}
                    >
                      {exercise.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {[
              ["Sets", "sets"],
              ["Reps", "reps"],
              ["Rest Time (giây)", "restTime"],
            ].map(([label, key]) => (
              <label className="admin-form-field" key={key}>
                {label}
                <input
                  type="number"
                  min={key === "restTime" ? 0 : 1}
                  value={form[key] ?? ""}
                  onChange={(event) => {
                    const normalized = event.target.value.replace(/^0+(?=\d)/, "");
                    setForm({ ...form, [key]: normalized });
                  }}
                  required
                />
              </label>
            ))}
            {formError && <div className="admin-form-error">{formError}</div>}
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() => setModal(null)}
              >
                Hủy
              </button>
              <button
                type="submit"
                className="admin-button admin-button--primary"
                disabled={saving}
              >
                {saving ? "Đang lưu..." : "Lưu"}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}
      {(modal === "delete-exercise" || modal === "delete-day" || modal === "delete-plan") && (
        <Modal
          title={
            modal === "delete-exercise"
              ? "Xác nhận xóa bài tập"
              : modal === "delete-day"
                ? "Xác nhận xóa ngày tập"
                : "Xác nhận xóa chương trình"
          }
          onClose={() => setModal(null)}
        >
          <div>
            {modal === "delete-exercise" ? (
              <p className="admin-confirm-message">
                {`Bạn có chắc chắn muốn xóa "${form?.exerciseName || "bài tập này"}" khỏi ngày tập?`}
              </p>
            ) : modal === "delete-day" ? (
              <>
                <p className="admin-confirm-message">
                  {`Bạn có chắc chắn muốn xóa ${form?.dayName ? `DAY ${form.dayOrder} - ${form.dayName}` : "ngày tập này"}?`}
                </p>
                <p className="admin-confirm-message">
                  Toàn bộ bài tập trong ngày này cũng sẽ bị xóa.
                </p>
              </>
            ) : (
              <>
                <p className="admin-confirm-message">
                  {`Bạn có chắc chắn muốn xóa chương trình "${planDetail?.title || ""}"?`}
                </p>
                <p className="admin-confirm-message">
                  Toàn bộ ngày tập và bài tập thuộc giáo án này sẽ bị xóa.
                </p>
              </>
            )}
            {formError && <div className="admin-form-error">{formError}</div>}
            <div className="admin-modal-actions">
              <button
                type="button"
                className="admin-button admin-button--secondary"
                onClick={() => setModal(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={
                  modal === "delete-exercise"
                    ? handleDeleteExercise
                    : modal === "delete-day"
                      ? handleDeleteWorkoutDay
                      : handleDeletePlan
                }
                disabled={saving}
                className="admin-button admin-button--danger"
              >
                {saving
                  ? "Đang xóa..."
                  : modal === "delete-exercise"
                    ? "Xóa"
                    : modal === "delete-day"
                      ? "Xóa ngày tập"
                      : "Xóa chương trình"}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};

export default WorkoutTemplatesPage;
