import { Hono } from "hono";
import { getSupabaseAdmin } from "../lib/supabase.ts";
import { hashPassword } from "../lib/session.ts";

export const catalogRoutes = new Hono();

// ==================== EXERCISES ====================
catalogRoutes.get("/api/exercises/summary", async (c) => {
  const sb = getSupabaseAdmin();
  const [{ data: exRows }, { data: mediaRows }, { data: mgRows }, { data: eqRows }] = await Promise.all([
    sb.from("Exercises").select("*").order("exerciseId", { ascending: true }),
    sb.from("ExerciseMedia").select("*").order("sortOrder", { ascending: true }),
    sb.from("ExerciseMuscleGroups").select("exerciseId, role, group:MuscleGroups(groupName)"),
    sb.from("ExerciseEquipment").select("exerciseId, eq:Equipment(equipmentName)"),
  ]);

  const list = (exRows || []).map((ex) => {
    const media = (mediaRows || []).filter((m) => m.exerciseId === ex.exerciseId);
    const primary = (mgRows || [])
      .filter((m: any) => m.exerciseId === ex.exerciseId && m.role === "PRIMARY")
      .map((m: any) => m.group?.groupName)
      .filter(Boolean);
    const secondary = (mgRows || [])
      .filter((m: any) => m.exerciseId === ex.exerciseId && m.role === "SECONDARY")
      .map((m: any) => m.group?.groupName)
      .filter(Boolean);
    const eq = (eqRows || [])
      .filter((e: any) => e.exerciseId === ex.exerciseId)
      .map((e: any) => e.eq?.equipmentName)
      .filter(Boolean);

    return {
      ...ex,
      preview: media.find((m) => m.mediaType === "IMAGE")?.mediaUrl || media[0]?.mediaUrl || null,
      media: media.map((m) => ({ mediaId: m.mediaId, mediaUrl: m.mediaUrl, mediaType: m.mediaType })),
      primaryMuscles: primary.join(", ") || null,
      secondaryMuscles: secondary.join(", ") || null,
      equipment: eq.join(", ") || null,
    };
  });

  return c.json(list);
});

catalogRoutes.get("/api/exercises", async (c) => {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from("Exercises").select("*").order("exerciseId", { ascending: false });
  if (error) return c.json({ message: error.message }, 500);
  return c.json(data || []);
});
catalogRoutes.get("/exercises", async (c) => {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from("Exercises").select("*").order("exerciseId", { ascending: false });
  if (error) return c.json({ message: error.message }, 500);
  return c.json(data || []);
});

catalogRoutes.get("/api/exercises/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  const { data: ex } = await sb.from("Exercises").select("*").eq("exerciseId", id).maybeSingle();
  if (!ex) return c.json({ message: "Không tìm thấy bài tập" }, 404);

  const [{ data: media }, { data: mgs }, { data: eqs }] = await Promise.all([
    sb.from("ExerciseMedia").select("*").eq("exerciseId", id).order("sortOrder", { ascending: true }),
    sb.from("ExerciseMuscleGroups").select("role, group:MuscleGroups(groupId, groupName)").eq("exerciseId", id),
    sb.from("ExerciseEquipment").select("eq:Equipment(equipmentId, equipmentName)").eq("exerciseId", id),
  ]);

  const primary = (mgs || []).filter((m: any) => m.role === "PRIMARY").map((m: any) => m.group?.groupName).filter(Boolean);
  const secondary = (mgs || []).filter((m: any) => m.role === "SECONDARY").map((m: any) => m.group?.groupName).filter(Boolean);
  const eq = (eqs || []).map((e: any) => e.eq?.equipmentName).filter(Boolean);

  return c.json({
    ...ex,
    preview: (media || []).find((m) => m.mediaType === "IMAGE")?.mediaUrl || (media || [])[0]?.mediaUrl || null,
    media: (media || []).map((m) => ({ mediaId: m.mediaId, mediaUrl: m.mediaUrl, mediaType: m.mediaType })),
    primaryMuscles: primary.join(", ") || null,
    secondaryMuscles: secondary.join(", ") || null,
    equipment: eq.join(", ") || null,
  });
});

catalogRoutes.post("/api/exercises", async (c) => {
  const body = await c.req.json();
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Exercises")
    .insert({
      name: body.name,
      description: body.description || null,
      instructions: body.instructions || null,
      cautions: body.cautions || null,
      difficulty: body.difficulty || "MEDIUM",
    })
    .select("*")
    .single();
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Thêm bài tập thành công", data }, 201);
});

catalogRoutes.put("/api/exercises/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const body = await c.req.json();
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Exercises")
    .update({
      name: body.name,
      description: body.description ?? null,
      instructions: body.instructions ?? null,
      cautions: body.cautions ?? null,
      difficulty: body.difficulty || "MEDIUM",
    })
    .eq("exerciseId", id)
    .select("*")
    .single();
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Cập nhật bài tập thành công", data });
});

catalogRoutes.delete("/api/exercises/:id", async (c) => {
  const id = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  const { error } = await sb.from("Exercises").delete().eq("exerciseId", id);
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Đã xóa bài tập" });
});

// ==================== WORKOUT PLANS & TEMPLATES ====================
async function getTemplatesHandler(c: any) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("WorkoutPlans")
    .select("*, days:WorkoutDays(dayId)")
    .eq("isTemplate", true)
    .order("planId", { ascending: false });
  if (error) return c.json({ message: error.message }, 500);
  const templates = (data || []).map((t: any) => ({
    ...t,
    totalDays: (t.days || []).length,
  }));
  return c.json(templates);
}

catalogRoutes.get("/workoutplans/templates", getTemplatesHandler);
catalogRoutes.get("/api/workout-plans/templates", getTemplatesHandler);
catalogRoutes.get("/api/workoutplans/templates", getTemplatesHandler);

async function getPlanDetailHandler(c: any) {
  const planId = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  const { data: plan } = await sb.from("WorkoutPlans").select("*").eq("planId", planId).maybeSingle();
  if (!plan) return c.json({ message: "Không tìm thấy lịch tập" }, 404);

  const { data: days } = await sb.from("WorkoutDays").select("*").eq("planId", planId).order("order", { ascending: true });
  const dayIds = (days || []).map((d) => d.dayId);
  const { data: configs } = dayIds.length
    ? await sb
        .from("ExerciseConfigs")
        .select("*, ex:Exercises(name, description, instructions, cautions, difficulty)")
        .in("dayId", dayIds)
        .order("order", { ascending: true })
    : { data: [] };

  const exIds = Array.from(new Set((configs || []).map((cf: any) => cf.exerciseId).filter(Boolean)));
  const { data: mediaRows } = exIds.length
    ? await sb
        .from("ExerciseMedia")
        .select("mediaId, exerciseId, mediaUrl, mediaType, sortOrder")
        .in("exerciseId", exIds)
        .order("sortOrder", { ascending: true })
        .order("mediaId", { ascending: true })
    : { data: [] };

  return c.json({
    ...plan,
    totalDays: (days || []).length,
    days: (days || []).map((d) => ({
      dayId: d.dayId,
      dayName: d.dayName,
      dayOrder: d.order,
      weekDay: d.weekDay,
      exercises: (configs || [])
        .filter((cf) => cf.dayId === d.dayId)
        .map((cf: any) => ({
          configId: cf.configId,
          dayId: cf.dayId,
          exerciseId: cf.exerciseId,
          exerciseName: cf.ex?.name || "",
          exerciseDescription: cf.ex?.description || null,
          instructions: cf.ex?.instructions || null,
          cautions: cf.ex?.cautions || null,
          difficulty: cf.ex?.difficulty || null,
          sets: cf.sets,
          reps: cf.reps,
          restTime: cf.restTime,
          exerciseOrder: cf.order,
          media: (mediaRows || []).filter((m: any) => m.exerciseId === cf.exerciseId),
        })),
    })),
  });
}

catalogRoutes.get("/workoutplans/:id/detail", getPlanDetailHandler);
catalogRoutes.get("/api/workout-plans/:id/detail", getPlanDetailHandler);
catalogRoutes.get("/api/workoutplans/:id/detail", getPlanDetailHandler);

const VALID_PLAN_LEVELS = new Set(["BEGINNER", "INTERMEDIATE", "ADVANCED"]);

function validateWorkoutPlanPayload(body: any) {
  if (!body || typeof body.title !== "string" || !body.title.trim()) {
    return "Tên chương trình không được để trống";
  }
  if (body.title.trim().length > 150) return "Tên chương trình tối đa 150 ký tự";
  if (!VALID_PLAN_LEVELS.has(String(body.level || "").toUpperCase())) {
    return "Trình độ không hợp lệ";
  }
  const durationWeeks = Number(body.durationWeeks);
  if (!Number.isInteger(durationWeeks) || durationWeeks <= 0 || durationWeeks > 2147483647) {
    return "Số tuần của chương trình phải là số nguyên lớn hơn 0";
  }
  if (typeof body.isTemplate !== "boolean") return "isTemplate phải là boolean";
  if (
    body.goal !== undefined &&
    body.goal !== null &&
    (typeof body.goal !== "string" || body.goal.trim().length > 255)
  ) {
    return "Mục tiêu tối đa 255 ký tự";
  }
  return null;
}

async function resolveCreatorId(sb: ReturnType<typeof getSupabaseAdmin>, requestedId?: any) {
  const numericId = Number(requestedId);
  if (Number.isInteger(numericId) && numericId > 0) {
    const { data: existing } = await sb
      .from("Accounts")
      .select("accountId")
      .eq("accountId", numericId)
      .maybeSingle();
    if (existing?.accountId) return existing.accountId;
  }
  const { data: adminAcc } = await sb
    .from("Accounts")
    .select("accountId")
    .eq("role", "ADMIN")
    .order("accountId", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (adminAcc?.accountId) return adminAcc.accountId;

  const { data: anyAcc } = await sb
    .from("Accounts")
    .select("accountId")
    .order("accountId", { ascending: true })
    .limit(1)
    .maybeSingle();
  return anyAcc?.accountId ?? null;
}

async function createPlanHandler(c: any) {
  const body = await c.req.json();
  const validationError = validateWorkoutPlanPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const sb = getSupabaseAdmin();
  const creatorId = await resolveCreatorId(sb, body.creatorId);
  if (!creatorId) return c.json({ message: "Không tìm thấy tài khoản tạo lịch tập hợp lệ" }, 400);

  const { data, error } = await sb
    .from("WorkoutPlans")
    .insert({
      title: body.title.trim(),
      description: body.description ? String(body.description).trim() : null,
      creatorId,
      isTemplate: body.isTemplate,
      level: String(body.level).toUpperCase(),
      durationWeeks: Number(body.durationWeeks),
      goal: typeof body.goal === "string" && body.goal.trim() ? body.goal.trim() : null,
    })
    .select("*")
    .single();

  if (error || !data) return c.json({ message: error?.message || "Tạo chương trình thất bại" }, 500);
  return c.json({ message: "Tạo chương trình thành công", data }, 201);
}

async function updatePlanHandler(c: any) {
  const planId = Number(c.req.param("planId"));
  if (!Number.isInteger(planId) || planId <= 0) {
    return c.json({ message: "planId không hợp lệ" }, 400);
  }
  const body = await c.req.json();
  const validationError = validateWorkoutPlanPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("WorkoutPlans")
    .update({
      title: body.title.trim(),
      description: body.description ? String(body.description).trim() : null,
      level: String(body.level).toUpperCase(),
      isTemplate: body.isTemplate,
      durationWeeks: Number(body.durationWeeks),
      goal: typeof body.goal === "string" && body.goal.trim() ? body.goal.trim() : null,
    })
    .eq("planId", planId)
    .select("*")
    .maybeSingle();

  if (error) return c.json({ message: error.message || "Cập nhật chương trình thất bại" }, 500);
  if (!data) return c.json({ message: "Chương trình không tồn tại" }, 404);
  return c.json({ message: "Cập nhật chương trình thành công", data });
}

async function deletePlanHandler(c: any) {
  const planId = Number(c.req.param("planId"));
  if (!Number.isInteger(planId) || planId <= 0) {
    return c.json({ message: "planId không hợp lệ" }, 400);
  }
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("WorkoutPlans")
    .delete()
    .eq("planId", planId)
    .select("planId");

  if (error) {
    if (error.code === "23503") {
      return c.json({ message: "Không thể xóa chương trình đang được hội viên sử dụng." }, 409);
    }
    return c.json({ message: error.message || "Xóa chương trình thất bại" }, 500);
  }
  if (!data || data.length === 0) return c.json({ message: "Chương trình không tồn tại" }, 404);
  return c.json({ message: "Xóa chương trình thành công", data: { deletedPlanId: planId } });
}

catalogRoutes.post("/workoutplans/procedure", createPlanHandler);
catalogRoutes.post("/api/workoutplans/procedure", createPlanHandler);
catalogRoutes.post("/api/workout-plans/procedure", createPlanHandler);
catalogRoutes.post("/workoutplans", createPlanHandler);

catalogRoutes.put("/workoutplans/:planId/procedure", updatePlanHandler);
catalogRoutes.put("/api/workoutplans/:planId/procedure", updatePlanHandler);
catalogRoutes.put("/api/workout-plans/:planId/procedure", updatePlanHandler);
catalogRoutes.put("/api/workout-plans/:planId", updatePlanHandler);
catalogRoutes.put("/workoutplans/:planId", updatePlanHandler);

catalogRoutes.delete("/workoutplans/:planId", deletePlanHandler);
catalogRoutes.delete("/api/workoutplans/:planId", deletePlanHandler);
catalogRoutes.delete("/api/workout-plans/:planId", deletePlanHandler);

// ==================== WORKOUT DAYS ====================
function validateWorkoutDayPayload(body: any) {
  if (typeof body?.dayName !== "string" || !body.dayName.trim()) {
    return "Tên ngày tập không được để trống";
  }
  if (body.dayName.trim().length > 100) return "Tên ngày tập tối đa 100 ký tự";
  if (body.weekDay !== undefined && body.weekDay !== null && body.weekDay !== "") {
    const wd = Number(body.weekDay);
    if (!Number.isInteger(wd) || wd < 1 || wd > 7) {
      return "Ngày trong tuần phải từ 1 đến 7 hoặc để trống";
    }
  }
  return null;
}

async function addWorkoutDayHandler(c: any) {
  const planId = Number(c.req.param("planId"));
  if (!Number.isInteger(planId) || planId <= 0) {
    return c.json({ message: "planId không hợp lệ" }, 400);
  }
  const body = await c.req.json();
  const validationError = validateWorkoutDayPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const weekDay = body.weekDay === "" || body.weekDay == null ? null : Number(body.weekDay);
  const sb = getSupabaseAdmin();

  const { data: plan } = await sb.from("WorkoutPlans").select("planId").eq("planId", planId).maybeSingle();
  if (!plan) return c.json({ message: "Chương trình không tồn tại" }, 404);

  if (weekDay !== null) {
    const { data: dupDay } = await sb
      .from("WorkoutDays")
      .select("dayId")
      .eq("planId", planId)
      .eq("weekDay", weekDay)
      .limit(1)
      .maybeSingle();
    if (dupDay) {
      return c.json({ message: "Ngày này đã có buổi tập trong chương trình" }, 400);
    }
  }

  const { data: lastDay } = await sb
    .from("WorkoutDays")
    .select("order")
    .eq("planId", planId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = Number(lastDay?.order || 0) + 1;

  const { data, error } = await sb
    .from("WorkoutDays")
    .insert({
      planId,
      dayName: body.dayName.trim(),
      order: nextOrder,
      weekDay,
    })
    .select("*")
    .single();

  if (error || !data) return c.json({ message: error?.message || "Thêm ngày tập thất bại" }, 500);
  return c.json({
    message: "Thêm ngày tập thành công",
    data: { ...data, dayOrder: data.order },
  }, 201);
}

async function updateWorkoutDayHandler(c: any) {
  const dayId = Number(c.req.param("dayId"));
  if (!Number.isInteger(dayId) || dayId <= 0) {
    return c.json({ message: "dayId không hợp lệ" }, 400);
  }
  const body = await c.req.json();
  const validationError = validateWorkoutDayPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const weekDay = body.weekDay === "" || body.weekDay == null ? null : Number(body.weekDay);
  const sb = getSupabaseAdmin();

  const { data: existing } = await sb.from("WorkoutDays").select("dayId, planId").eq("dayId", dayId).maybeSingle();
  if (!existing) return c.json({ message: "Ngày tập không tồn tại" }, 404);

  if (weekDay !== null) {
    const { data: dupDay } = await sb
      .from("WorkoutDays")
      .select("dayId")
      .eq("planId", existing.planId)
      .eq("weekDay", weekDay)
      .neq("dayId", dayId)
      .limit(1)
      .maybeSingle();
    if (dupDay) {
      return c.json({ message: "Ngày này đã có buổi tập trong chương trình" }, 400);
    }
  }

  const { data, error } = await sb
    .from("WorkoutDays")
    .update({ dayName: body.dayName.trim(), weekDay })
    .eq("dayId", dayId)
    .select("*")
    .single();

  if (error || !data) return c.json({ message: error?.message || "Cập nhật ngày tập thất bại" }, 500);
  return c.json({ message: "Cập nhật ngày tập thành công", data });
}

async function deleteWorkoutDayHandler(c: any) {
  const dayId = Number(c.req.param("dayId"));
  if (!Number.isInteger(dayId) || dayId <= 0) {
    return c.json({ message: "dayId không hợp lệ" }, 400);
  }
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb.from("WorkoutDays").select("dayId, planId").eq("dayId", dayId).maybeSingle();
  if (!existing) return c.json({ message: "Ngày tập không tồn tại" }, 404);

  const { error } = await sb.from("WorkoutDays").delete().eq("dayId", dayId);
  if (error) return c.json({ message: error.message || "Xóa ngày tập thất bại" }, 500);

  const { data: remaining } = await sb
    .from("WorkoutDays")
    .select("dayId, order")
    .eq("planId", existing.planId)
    .order("order", { ascending: true });

  for (let i = 0; i < (remaining || []).length; i++) {
    const row = remaining![i];
    if (Number(row.order) !== i + 1) {
      await sb.from("WorkoutDays").update({ order: i + 1 }).eq("dayId", row.dayId);
    }
  }

  return c.json({
    message: "Xóa ngày tập thành công",
    data: { deletedDayId: dayId, planId: existing.planId },
  });
}

catalogRoutes.post("/workoutdays/plan/:planId", addWorkoutDayHandler);
catalogRoutes.post("/api/workoutdays/plan/:planId", addWorkoutDayHandler);
catalogRoutes.put("/workoutdays/:dayId/procedure", updateWorkoutDayHandler);
catalogRoutes.put("/api/workoutdays/:dayId/procedure", updateWorkoutDayHandler);
catalogRoutes.put("/workoutdays/:dayId", updateWorkoutDayHandler);
catalogRoutes.delete("/workoutdays/:dayId", deleteWorkoutDayHandler);
catalogRoutes.delete("/api/workoutdays/:dayId", deleteWorkoutDayHandler);

// ==================== EXERCISE CONFIGS ====================
function validateExerciseConfigPayload(body: any) {
  const sets = Number(body?.sets);
  const reps = Number(body?.reps);
  const restTime = Number(body?.restTime ?? 0);
  if (!Number.isInteger(sets) || sets <= 0 || !Number.isInteger(reps) || reps <= 0 || !Number.isInteger(restTime) || restTime < 0) {
    return "Sets/Reps phải là số nguyên lớn hơn 0 và Rest Time không âm";
  }
  return null;
}

async function addExerciseConfigHandler(c: any) {
  const dayId = Number(c.req.param("dayId"));
  const body = await c.req.json();
  const exerciseId = Number(body?.exerciseId);
  if (!Number.isInteger(dayId) || dayId <= 0 || !Number.isInteger(exerciseId) || exerciseId <= 0) {
    return c.json({ message: "dayId hoặc exerciseId không hợp lệ" }, 400);
  }
  const validationError = validateExerciseConfigPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const sb = getSupabaseAdmin();
  const [{ data: day }, { data: ex }] = await Promise.all([
    sb.from("WorkoutDays").select("dayId").eq("dayId", dayId).maybeSingle(),
    sb.from("Exercises").select("exerciseId").eq("exerciseId", exerciseId).maybeSingle(),
  ]);
  if (!day) return c.json({ message: "Ngày tập không tồn tại" }, 404);
  if (!ex) return c.json({ message: "Bài tập không tồn tại" }, 404);

  const { data: lastCfg } = await sb
    .from("ExerciseConfigs")
    .select("order")
    .eq("dayId", dayId)
    .order("order", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nextOrder = Number(lastCfg?.order || 0) + 1;

  const { data, error } = await sb
    .from("ExerciseConfigs")
    .insert({
      dayId,
      exerciseId,
      sets: Number(body.sets),
      reps: Number(body.reps),
      restTime: Number(body.restTime ?? 60),
      order: nextOrder,
    })
    .select("*")
    .single();

  if (error || !data) return c.json({ message: error?.message || "Thêm bài tập thất bại" }, 500);
  return c.json({
    message: "Thêm bài tập vào ngày tập thành công",
    data: { ...data, exerciseOrder: data.order },
  }, 201);
}

async function updateExerciseConfigHandler(c: any) {
  const configId = Number(c.req.param("configId"));
  if (!Number.isInteger(configId) || configId <= 0) {
    return c.json({ message: "configId không hợp lệ" }, 400);
  }
  const body = await c.req.json();
  const validationError = validateExerciseConfigPayload(body);
  if (validationError) return c.json({ message: validationError }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("ExerciseConfigs")
    .update({
      sets: Number(body.sets),
      reps: Number(body.reps),
      restTime: Number(body.restTime ?? 60),
    })
    .eq("configId", configId)
    .select("*")
    .maybeSingle();

  if (error) return c.json({ message: error.message || "Cập nhật cấu hình thất bại" }, 500);
  if (!data) return c.json({ message: "Cấu hình bài tập không tồn tại" }, 404);
  return c.json({ message: "Cập nhật cấu hình bài tập thành công", data });
}

async function deleteExerciseConfigHandler(c: any) {
  const configId = Number(c.req.param("configId"));
  if (!Number.isInteger(configId) || configId <= 0) {
    return c.json({ message: "configId không hợp lệ" }, 400);
  }
  const sb = getSupabaseAdmin();
  const { data: existing } = await sb
    .from("ExerciseConfigs")
    .select("configId, dayId")
    .eq("configId", configId)
    .maybeSingle();
  if (!existing) return c.json({ message: "Bài tập không tồn tại trong ngày tập" }, 404);

  const { error } = await sb.from("ExerciseConfigs").delete().eq("configId", configId);
  if (error) return c.json({ message: error.message || "Xóa bài tập khỏi ngày tập thất bại" }, 500);

  const { data: remaining } = await sb
    .from("ExerciseConfigs")
    .select("configId, order")
    .eq("dayId", existing.dayId)
    .order("order", { ascending: true });

  for (let i = 0; i < (remaining || []).length; i++) {
    const row = remaining![i];
    if (Number(row.order) !== i + 1) {
      await sb.from("ExerciseConfigs").update({ order: i + 1 }).eq("configId", row.configId);
    }
  }

  return c.json({
    message: "Xóa bài tập khỏi ngày tập thành công",
    data: { deletedConfigId: configId, dayId: existing.dayId },
  });
}

catalogRoutes.post("/exerciseconfigs/day/:dayId", addExerciseConfigHandler);
catalogRoutes.post("/api/exerciseconfigs/day/:dayId", addExerciseConfigHandler);
catalogRoutes.put("/exerciseconfigs/:configId", updateExerciseConfigHandler);
catalogRoutes.put("/exerciseconfigs/:configId/procedure", updateExerciseConfigHandler);
catalogRoutes.put("/api/exerciseconfigs/:configId", updateExerciseConfigHandler);
catalogRoutes.put("/api/exerciseconfigs/:configId/procedure", updateExerciseConfigHandler);
catalogRoutes.delete("/exerciseconfigs/:configId", deleteExerciseConfigHandler);
catalogRoutes.delete("/api/exerciseconfigs/:configId", deleteExerciseConfigHandler);

// ==================== MUSCLE GROUPS & EQUIPMENT ====================
catalogRoutes.get("/musclegroups", async (c) => {
  const q = (c.req.query("q") || c.req.query("search") || "").trim();
  const sb = getSupabaseAdmin();
  let query = sb.from("MuscleGroups").select("*").order("groupId", { ascending: true });
  if (q) query = query.or(`groupName.ilike.%${q}%,function.ilike.%${q}%`);
  const { data, error } = await query;
  if (error) return c.json({ message: error.message }, 500);
  return c.json(data || []);
});

catalogRoutes.post("/musclegroups", async (c) => {
  const body = await c.req.json();
  const groupName = String(body?.groupName || "").trim();
  const func = body?.function != null ? String(body.function).trim() : null;
  if (!groupName) return c.json({ message: "Tên nhóm cơ không được để trống." }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("MuscleGroups")
    .insert({ groupName, function: func || null })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Tên nhóm cơ đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  return c.json({ message: "Thêm nhóm cơ thành công", data }, 201);
});

catalogRoutes.put("/musclegroups/:groupId", async (c) => {
  const groupId = Number(c.req.param("groupId"));
  const body = await c.req.json();
  const groupName = String(body?.groupName || "").trim();
  const func = body?.function != null ? String(body.function).trim() : null;
  if (!groupName) return c.json({ message: "Tên nhóm cơ không được để trống." }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("MuscleGroups")
    .update({ groupName, function: func || null })
    .eq("groupId", groupId)
    .select("*")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Tên nhóm cơ đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  if (!data) return c.json({ message: "Không tìm thấy nhóm cơ để cập nhật." }, 404);
  return c.json({ message: "Cập nhật nhóm cơ thành công", data });
});

catalogRoutes.delete("/musclegroups/:groupId", async (c) => {
  const groupId = Number(c.req.param("groupId"));
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("MuscleGroups")
    .delete()
    .eq("groupId", groupId)
    .select("groupId");
  if (error) {
    if (error.code === "23503") {
      return c.json({ message: "Không thể xóa nhóm cơ đang được sử dụng trong bài tập." }, 409);
    }
    return c.json({ message: error.message }, 500);
  }
  if (!data || data.length === 0) return c.json({ message: "Không tìm thấy nhóm cơ để xóa." }, 404);
  return c.json({ message: "Xóa nhóm cơ thành công" });
});

catalogRoutes.get("/equipment", async (c) => {
  const q = (c.req.query("q") || c.req.query("search") || "").trim();
  const sb = getSupabaseAdmin();
  let query = sb.from("Equipment").select("*").order("equipmentId", { ascending: true });
  if (q) query = query.ilike("equipmentName", `%${q}%`);
  const { data, error } = await query;
  if (error) return c.json({ message: error.message }, 500);
  return c.json(data || []);
});

catalogRoutes.post("/equipment", async (c) => {
  const body = await c.req.json();
  const equipmentName = String(body?.equipmentName || "").trim();
  if (!equipmentName) return c.json({ message: "Tên thiết bị không được để trống." }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Equipment")
    .insert({ equipmentName })
    .select("*")
    .single();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Tên thiết bị đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  return c.json({ message: "Thêm thiết bị thành công", data }, 201);
});

catalogRoutes.put("/equipment/:equipmentId", async (c) => {
  const equipmentId = Number(c.req.param("equipmentId"));
  const body = await c.req.json();
  const equipmentName = String(body?.equipmentName || "").trim();
  if (!equipmentName) return c.json({ message: "Tên thiết bị không được để trống." }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Equipment")
    .update({ equipmentName })
    .eq("equipmentId", equipmentId)
    .select("*")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Tên thiết bị đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  if (!data) return c.json({ message: "Không tìm thấy thiết bị để cập nhật." }, 404);
  return c.json({ message: "Cập nhật thiết bị thành công", data });
});

catalogRoutes.delete("/equipment/:equipmentId", async (c) => {
  const equipmentId = Number(c.req.param("equipmentId"));
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("Equipment")
    .delete()
    .eq("equipmentId", equipmentId)
    .select("equipmentId");
  if (error) {
    if (error.code === "23503") {
      return c.json({ message: "Không thể xóa thiết bị đang được sử dụng trong bài tập." }, 409);
    }
    return c.json({ message: error.message }, 500);
  }
  if (!data || data.length === 0) return c.json({ message: "Không tìm thấy thiết bị để xóa." }, 404);
  return c.json({ message: "Xóa thiết bị thành công" });
});

// ==================== ADMIN: USERS ====================
async function getUsersHandler(c: any) {
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("GymUsers")
    .select("*, account:Accounts(accountId, username, email, role, status, createdAt)")
    .order("profileId", { ascending: false });
  if (error) return c.json({ message: error.message }, 500);
  const users = (data || []).map((u: any) => ({
    profileId: u.profileId,
    accountId: u.accountId,
    fullName: u.fullName,
    gender: u.gender,
    level: u.level,
    goal: u.goal,
    sessionsPerWeek: u.sessionsPerWeek,
    profileStatus: u.status,
    username: u.account?.username,
    email: u.account?.email,
    role: u.account?.role,
    accountStatus: u.account?.status,
    createdAt: u.account?.createdAt,
  }));
  return c.json(users);
}

catalogRoutes.get("/gymusers", getUsersHandler);
catalogRoutes.get("/api/users", getUsersHandler);

catalogRoutes.post("/api/users", async (c) => {
  const body = await c.req.json();
  const sb = getSupabaseAdmin();
  const hashed = await hashPassword(body.password || "123456");
  const { data: acc, error: accErr } = await sb
    .from("Accounts")
    .insert({
      username: body.username || body.email?.split("@")[0],
      email: body.email,
      password: hashed,
      role: "GYM_USER",
      status: body.accountStatus || "ACTIVE",
    })
    .select("*")
    .single();
  if (accErr || !acc) return c.json({ message: accErr?.message || "Lỗi tạo tài khoản" }, 500);

  const { data: user, error: uErr } = await sb
    .from("GymUsers")
    .insert({
      accountId: acc.accountId,
      fullName: body.fullName,
      gender: body.gender || null,
      level: body.level || "BEGINNER",
      goal: body.goal || null,
      sessionsPerWeek: body.sessionsPerWeek ? Number(body.sessionsPerWeek) : null,
      status: body.profileStatus || "ACTIVE",
    })
    .select("*")
    .single();
  if (uErr) return c.json({ message: uErr.message }, 500);
  return c.json({ message: "Thêm người dùng thành công", data: { ...acc, ...user } }, 201);
});

// ==================== ADMIN: DASHBOARD ====================
function resolveDashboardPeriod(c: any) {
  const range = (c.req.query("range") || "THIS_MONTH").toUpperCase();
  const now = new Date();
  const endDate = c.req.query("endDate") || now.toISOString().slice(0, 10);
  let startDate = c.req.query("startDate") || "";
  let groupBy: "DAY" | "MONTH" = "MONTH";

  if (!startDate) {
    if (range === "ALL") {
      startDate = "2020-01-01";
      groupBy = "MONTH";
    } else if (range === "LAST_7_DAYS" || range === "THIS_WEEK") {
      const d = new Date(now);
      d.setDate(d.getDate() - 6);
      startDate = d.toISOString().slice(0, 10);
      groupBy = "DAY";
    } else if (range === "LAST_30_DAYS") {
      const d = new Date(now);
      d.setDate(d.getDate() - 29);
      startDate = d.toISOString().slice(0, 10);
      groupBy = "DAY";
    } else if (range === "THIS_YEAR") {
      startDate = `${now.getFullYear()}-01-01`;
      groupBy = "MONTH";
    } else {
      // THIS_MONTH
      startDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
      groupBy = "DAY";
    }
  } else {
    const diffDays = (new Date(endDate).getTime() - new Date(startDate).getTime()) / (1000 * 60 * 60 * 24);
    groupBy = diffDays <= 45 ? "DAY" : "MONTH";
  }

  return { range, startDate, endDate, groupBy };
}

catalogRoutes.get("/api/dashboard/summary", async (c) => {
  const period = resolveDashboardPeriod(c);
  const sb = getSupabaseAdmin();
  const startIso = `${period.startDate}T00:00:00.000Z`;
  const endIso = `${period.endDate}T23:59:59.999Z`;

  let templatesQuery = sb.from("WorkoutPlans").select("planId", { count: "exact", head: true }).eq("isTemplate", true);
  let newUsersQuery = sb.from("Accounts").select("accountId", { count: "exact", head: true }).eq("role", "GYM_USER");
  let sessionsQuery = sb.from("WorkoutSessions").select("workoutSessionId", { count: "exact", head: true });

  if (period.range !== "ALL") {
    templatesQuery = templatesQuery.gte("createdAt", startIso).lte("createdAt", endIso);
    newUsersQuery = newUsersQuery.gte("createdAt", startIso).lte("createdAt", endIso);
    sessionsQuery = sessionsQuery.gte("startTime", startIso).lte("startTime", endIso);
  }

  const [usersRes, exRes, plansRes, newUsersRes, sessionsRes] = await Promise.all([
    sb.from("GymUsers").select("profileId", { count: "exact", head: true }),
    sb.from("Exercises").select("exerciseId", { count: "exact", head: true }),
    templatesQuery,
    newUsersQuery,
    sessionsQuery,
  ]);

  return c.json({
    period,
    data: {
      totalUsers: usersRes.count || 0,
      totalExercises: exRes.count || 0,
      totalWorkoutTemplates: plansRes.count || 0,
      newUsersThisMonth: newUsersRes.count || 0,
      workoutSessionsThisMonth: sessionsRes.count || 0,
    },
  });
});

catalogRoutes.get("/api/dashboard/recent-users", async (c) => {
  const period = resolveDashboardPeriod(c);
  const limit = Number(c.req.query("limit") || 5);
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("GymUsers")
    .select("profileId, fullName, level, status, account:Accounts(email, createdAt)")
    .order("profileId", { ascending: false })
    .limit(limit);

  return c.json({
    period,
    data: (data || []).map((u: any) => ({
      profileId: u.profileId,
      fullName: u.fullName,
      level: u.level,
      status: u.status,
      email: u.account?.email,
      createdAt: u.account?.createdAt,
    })),
  });
});

catalogRoutes.get("/api/dashboard/recent-workout-templates", async (c) => {
  const period = resolveDashboardPeriod(c);
  const limit = Number(c.req.query("limit") || 5);
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("WorkoutPlans")
    .select("planId, title, level, goal, createdAt, days:WorkoutDays(dayId)")
    .eq("isTemplate", true)
    .order("createdAt", { ascending: false })
    .limit(limit);

  return c.json({
    period,
    data: (data || []).map((p: any) => ({
      planId: p.planId,
      title: p.title,
      level: p.level,
      goal: p.goal,
      createdAt: p.createdAt,
      totalDays: (p.days || []).length,
    })),
  });
});

catalogRoutes.get("/api/dashboard/user-growth", async (c) => {
  const period = resolveDashboardPeriod(c);
  const sb = getSupabaseAdmin();
  let query = sb.from("Accounts").select("createdAt").eq("role", "GYM_USER");
  if (period.range !== "ALL") {
    query = query.gte("createdAt", `${period.startDate}T00:00:00.000Z`).lte("createdAt", `${period.endDate}T23:59:59.999Z`);
  }
  const { data } = await query;

  const buckets = new Map<string, number>();
  for (const row of data || []) {
    if (!row.createdAt) continue;
    const key = period.groupBy === "DAY" ? String(row.createdAt).slice(0, 10) : String(row.createdAt).slice(0, 7);
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  const result = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, totalUsers]) => ({ monthKey, label: monthKey, totalUsers }));

  return c.json({ period, data: result });
});

catalogRoutes.get("/api/dashboard/workout-activity", async (c) => {
  const period = resolveDashboardPeriod(c);
  const sb = getSupabaseAdmin();
  let query = sb.from("WorkoutSessions").select("startTime");
  if (period.range !== "ALL") {
    query = query.gte("startTime", `${period.startDate}T00:00:00.000Z`).lte("startTime", `${period.endDate}T23:59:59.999Z`);
  }
  const { data } = await query;

  const buckets = new Map<string, number>();
  for (const row of data || []) {
    if (!row.startTime) continue;
    const key = period.groupBy === "DAY" ? String(row.startTime).slice(0, 10) : String(row.startTime).slice(0, 7);
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  const result = Array.from(buckets.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, totalSessions]) => ({ monthKey, label: monthKey, totalSessions }));

  return c.json({ period, data: result });
});

catalogRoutes.get("/api/dashboard/exercise-statistics", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb.from("Exercises").select("difficulty");
  const counts = new Map<string, number>([["EASY", 0], ["MEDIUM", 0], ["HARD", 0]]);
  for (const row of data || []) {
    const diff = String(row.difficulty || "MEDIUM").toUpperCase();
    counts.set(diff, (counts.get(diff) || 0) + 1);
  }
  const result = Array.from(counts.entries()).map(([difficulty, totalExercises]) => ({
    difficulty,
    totalExercises,
  }));
  return c.json({ data: result });
});
