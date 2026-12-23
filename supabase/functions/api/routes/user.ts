import { Hono } from "hono";
import { getSupabaseAdmin } from "../lib/supabase.ts";
import { comparePassword, hashPassword, verifyToken } from "../lib/session.ts";

export const userRoutes = new Hono();

async function buildEnrichedExercises(sb: ReturnType<typeof getSupabaseAdmin>, exerciseIds: number[]) {
  if (exerciseIds.length === 0) return new Map<number, any>();
  const uniqueIds = Array.from(new Set(exerciseIds));

  const [{ data: exRows }, { data: mediaRows }, { data: muscleRows }, { data: eqRows }] = await Promise.all([
    sb.from("Exercises").select("*").in("exerciseId", uniqueIds),
    sb.from("ExerciseMedia").select("*").in("exerciseId", uniqueIds).order("sortOrder", { ascending: true }),
    sb.from("ExerciseMuscleGroups").select("exerciseId, role, group:MuscleGroups(groupName)").in("exerciseId", uniqueIds),
    sb.from("ExerciseEquipment").select("exerciseId, eq:Equipment(equipmentName)").in("exerciseId", uniqueIds),
  ]);

  const map = new Map<number, any>();
  for (const ex of exRows || []) {
    const media = (mediaRows || []).filter((m) => m.exerciseId === ex.exerciseId);
    const primary = (muscleRows || [])
      .filter((m: any) => m.exerciseId === ex.exerciseId && m.role === "PRIMARY")
      .map((m: any) => m.group?.groupName)
      .filter(Boolean);
    const secondary = (muscleRows || [])
      .filter((m: any) => m.exerciseId === ex.exerciseId && m.role === "SECONDARY")
      .map((m: any) => m.group?.groupName)
      .filter(Boolean);
    const eq = (eqRows || [])
      .filter((e: any) => e.exerciseId === ex.exerciseId)
      .map((e: any) => e.eq?.equipmentName)
      .filter(Boolean);

    map.set(ex.exerciseId, {
      ...ex,
      preview: media.find((m) => m.mediaType === "IMAGE")?.mediaUrl || media[0]?.mediaUrl || null,
      media: media.map((m) => ({ mediaUrl: m.mediaUrl, mediaType: m.mediaType })),
      primaryMuscles: primary.join(", ") || null,
      secondaryMuscles: secondary.join(", ") || null,
      equipment: eq.join(", ") || null,
    });
  }
  return map;
}

// GET /api/user/profile/:accountId
userRoutes.get("/profile/:accountId", async (c) => {
  const accountId = Number(c.req.param("accountId"));
  const sb = getSupabaseAdmin();

  const { data: acc } = await sb
    .from("Accounts")
    .select("accountId, username, email, status")
    .eq("accountId", accountId)
    .maybeSingle();

  const { data: user } = await sb
    .from("GymUsers")
    .select("*")
    .eq("accountId", accountId)
    .maybeSingle();

  if (!acc || !user) return c.json({ message: "Không tìm thấy hồ sơ người dùng" }, 404);

  const { data: metric } = await sb
    .from("BodyMetrics")
    .select("height, weight, recordedAt")
    .eq("profileId", user.profileId)
    .order("recordedAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  return c.json({
    data: {
      accountId: acc.accountId,
      profileId: user.profileId,
      username: acc.username,
      email: acc.email,
      fullName: user.fullName,
      gender: user.gender,
      level: user.level,
      goal: user.goal,
      sessionsPerWeek: user.sessionsPerWeek,
      height: metric?.height ?? null,
      weight: metric?.weight ?? null,
      bodyMetricUpdatedAt: metric?.recordedAt ?? null,
      accountStatus: acc.status,
      profileStatus: user.status,
    },
  });
});

// PUT /api/user/profile/:profileId
userRoutes.put("/profile/:profileId", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const body = await c.req.json();
  const sb = getSupabaseAdmin();

  const { data: updated, error } = await sb
    .from("GymUsers")
    .update({
      fullName: body.fullName,
      gender: body.gender ?? null,
      level: body.level || "BEGINNER",
      goal: body.goal ?? null,
      sessionsPerWeek: body.sessionsPerWeek ? Number(body.sessionsPerWeek) : null,
    })
    .eq("profileId", profileId)
    .select("*")
    .single();

  if (error || !updated) return c.json({ message: error?.message || "Cập nhật thất bại" }, 500);

  if (body.height || body.weight) {
    await sb.from("BodyMetrics").insert({
      profileId,
      height: body.height ? Number(body.height) : null,
      weight: body.weight ? Number(body.weight) : null,
    });
  }

  const { data: acc } = await sb
    .from("Accounts")
    .select("username, email, status")
    .eq("accountId", updated.accountId)
    .single();

  return c.json({
    message: "Cập nhật hồ sơ thành công",
    data: {
      ...updated,
      username: acc?.username,
      email: acc?.email,
      height: body.height ?? null,
      weight: body.weight ?? null,
      bodyMetricUpdatedAt: new Date().toISOString(),
      accountStatus: acc?.status || "ACTIVE",
      profileStatus: updated.status,
    },
  });
});

// PUT /api/user/profile/:accountId/change-password
userRoutes.put("/profile/:accountId/change-password", async (c) => {
  const accountId = Number(c.req.param("accountId"));
  const { oldPassword, newPassword, confirmPassword } = await c.req.json();
  if (!oldPassword || !newPassword) return c.json({ message: "Thiếu mật khẩu cũ hoặc mới" }, 400);
  if (confirmPassword && newPassword !== confirmPassword) {
    return c.json({ message: "Mật khẩu xác nhận không khớp" }, 400);
  }

  const sb = getSupabaseAdmin();
  const { data: acc } = await sb.from("Accounts").select("password").eq("accountId", accountId).single();
  if (!acc) return c.json({ message: "Không tìm thấy tài khoản" }, 404);

  const valid = await comparePassword(oldPassword, acc.password);
  if (!valid) return c.json({ message: "Mật khẩu hiện tại không đúng" }, 400);

  const hashed = await hashPassword(newPassword);
  await sb.from("Accounts").update({ password: hashed }).eq("accountId", accountId);
  return c.json({ message: "Đổi mật khẩu thành công" });
});

// GET /api/user/:profileId/body-metrics
userRoutes.get("/:profileId/body-metrics", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("BodyMetrics")
    .select("*")
    .eq("profileId", profileId)
    .order("recordedAt", { ascending: false });
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ data: data || [] });
});

// GET /api/user/:profileId/active-plan
userRoutes.get("/:profileId/active-plan", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();

  const { data: link } = await sb
    .from("GymUserWorkoutPlans")
    .select("*, plan:WorkoutPlans(*)")
    .eq("profileId", profileId)
    .eq("status", "ACTIVE")
    .order("joinedAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!link || !link.plan) return c.json({ data: null });

  const plan = link.plan as any;
  const { data: days } = await sb
    .from("WorkoutDays")
    .select("*")
    .eq("planId", plan.planId)
    .order("order", { ascending: true });

  const dayIds = (days || []).map((d) => d.dayId);
  const { data: configs } = dayIds.length
    ? await sb.from("ExerciseConfigs").select("*").in("dayId", dayIds).order("order", { ascending: true })
    : { data: [] };

  const exMap = await buildEnrichedExercises(sb, (configs || []).map((cf) => cf.exerciseId));

  const enrichedDays = (days || []).map((d) => ({
    dayId: d.dayId,
    dayName: d.dayName,
    dayOrder: d.order,
    weekDay: d.weekDay,
    exercises: (configs || [])
      .filter((cf) => cf.dayId === d.dayId)
      .map((cf) => {
        const ex = exMap.get(cf.exerciseId);
        return {
          configId: cf.configId,
          exerciseId: cf.exerciseId,
          exerciseName: ex?.name || "",
          instructions: ex?.instructions || null,
          cautions: ex?.cautions || null,
          sets: cf.sets,
          reps: cf.reps,
          restTime: cf.restTime,
          primaryMuscles: ex?.primaryMuscles || null,
          equipment: ex?.equipment || null,
          preview: ex?.preview || null,
          media: ex?.media || [],
        };
      }),
  }));

  const startedAt = link.startedAt ? new Date(link.startedAt) : new Date(link.joinedAt);
  const diffDays = Math.max(0, Math.floor((Date.now() - startedAt.getTime()) / (1000 * 60 * 60 * 24)));
  const currentWeek = Math.min(plan.durationWeeks || 8, Math.floor(diffDays / 7) + 1);

  const weekStart = new Date();
  weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
  weekStart.setHours(0, 0, 0, 0);

  const { count: completedThisWeek } = await sb
    .from("WorkoutSessions")
    .select("workoutSessionId", { count: "exact", head: true })
    .eq("profileId", profileId)
    .eq("status", "COMPLETED")
    .gte("startTime", weekStart.toISOString());

  return c.json({
    data: {
      planId: plan.planId,
      title: plan.title,
      description: plan.description,
      level: plan.level,
      goal: plan.goal,
      durationWeeks: plan.durationWeeks || 8,
      currentWeek,
      totalDays: enrichedDays.length,
      completedThisWeek: completedThisWeek || 0,
      isTemplate: Boolean(plan.isTemplate),
      creatorId: plan.creatorId ?? null,
      status: "ACTIVE",
      startedAt: link.startedAt || link.joinedAt,
      days: enrichedDays,
    },
  });
});

// GET /api/user/:profileId/today-workout
userRoutes.get("/:profileId/today-workout", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();

  const { data: link } = await sb
    .from("GymUserWorkoutPlans")
    .select("planId, plan:WorkoutPlans(title)")
    .eq("profileId", profileId)
    .eq("status", "ACTIVE")
    .order("joinedAt", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!link) return c.json({ data: null });

  const { data: days } = await sb
    .from("WorkoutDays")
    .select("*")
    .eq("planId", link.planId)
    .order("order", { ascending: true });

  if (!days || days.length === 0) return c.json({ data: null });

  const jsDay = new Date().getDay();
  const isoWeekDay = jsDay === 0 ? 7 : jsDay;
  const hasScheduledWeekDays = days.some((d) => d.weekDay != null);
  const todayDay = hasScheduledWeekDays
    ? days.find((d) => Number(d.weekDay) === isoWeekDay) || null
    : days[0];

  if (!todayDay) return c.json({ data: null });

  const { data: configs } = await sb
    .from("ExerciseConfigs")
    .select("*")
    .eq("dayId", todayDay.dayId)
    .order("order", { ascending: true });

  const exMap = await buildEnrichedExercises(sb, (configs || []).map((cf) => cf.exerciseId));
  const exercises = (configs || []).map((cf) => {
    const ex = exMap.get(cf.exerciseId);
    return {
      configId: cf.configId,
      exerciseId: cf.exerciseId,
      exerciseName: ex?.name || "",
      instructions: ex?.instructions || null,
      cautions: ex?.cautions || null,
      sets: cf.sets,
      reps: cf.reps,
      restTime: cf.restTime,
      primaryMuscles: ex?.primaryMuscles || null,
      equipment: ex?.equipment || null,
      preview: ex?.preview || null,
      media: ex?.media || [],
    };
  });

  return c.json({
    data: {
      planId: link.planId,
      dayId: todayDay.dayId,
      dayName: todayDay.dayName,
      planTitle: (link.plan as any)?.title || "",
      totalExercises: exercises.length,
      totalSets: exercises.reduce((s, e) => s + Number(e.sets || 0), 0),
      exercises,
    },
  });
});

// GET /api/user/:profileId/recommendations
userRoutes.get("/:profileId/recommendations", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();

  const { data: activeLink } = await sb
    .from("GymUserWorkoutPlans")
    .select("planId")
    .eq("profileId", profileId)
    .eq("status", "ACTIVE")
    .limit(1)
    .maybeSingle();

  if (activeLink) {
    return c.json({ data: { status: "HAS_ACTIVE_PLAN", plans: [] } });
  }

  const { data: user } = await sb.from("GymUsers").select("level, goal, sessionsPerWeek").eq("profileId", profileId).maybeSingle();
  const { data: templates } = await sb.from("WorkoutPlans").select("*, days:WorkoutDays(dayId)").eq("isTemplate", true);

  const scored = (templates || []).map((t: any) => {
    let score = 50;
    const reasons: string[] = [];
    if (user?.level && t.level === user.level) {
      score += 30;
      reasons.push(`Phù hợp trình độ ${t.level}`);
    }
    if (user?.goal && t.goal && String(t.goal).toLowerCase() === String(user.goal).toLowerCase()) {
      score += 20;
      reasons.push("Đúng mục tiêu tập luyện");
    }
    const totalDays = (t.days || []).length;
    return {
      planId: t.planId,
      title: t.title,
      description: t.description,
      level: t.level,
      goal: t.goal,
      durationWeeks: t.durationWeeks || 8,
      totalDays,
      matchScore: score,
      recommendReason: reasons.join(" • ") || "Lịch tập mẫu đề xuất",
    };
  }).sort((a, b) => b.matchScore - a.matchScore);

  return c.json({
    data: {
      status: scored.length > 0 ? "SUCCESS" : "NO_MATCH",
      plans: scored,
    },
  });
});

// POST /api/user/:profileId/apply-plan
userRoutes.post("/:profileId/apply-plan", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const { planId } = await c.req.json();
  const sb = getSupabaseAdmin();

  await sb.from("GymUserWorkoutPlans").update({ status: "CANCELLED" }).eq("profileId", profileId).eq("status", "ACTIVE");
  const { error } = await sb.from("GymUserWorkoutPlans").upsert({
    profileId,
    planId: Number(planId),
    status: "ACTIVE",
    startedAt: new Date().toISOString().slice(0, 10),
    joinedAt: new Date().toISOString(),
  });
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Áp dụng lịch tập thành công", data: { profileId, planId } });
});

// POST /api/user/:profileId/plans (create custom plan)
userRoutes.post("/:profileId/plans", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const body = await c.req.json();
  const sb = getSupabaseAdmin();

  const { data: user } = await sb.from("GymUsers").select("accountId").eq("profileId", profileId).single();
  if (!user) return c.json({ message: "Không tìm thấy người dùng" }, 404);

  const { data: plan, error: pErr } = await sb
    .from("WorkoutPlans")
    .insert({
      title: body.title,
      description: body.description || "",
      creatorId: user.accountId,
      isTemplate: false,
      level: body.level || "BEGINNER",
      durationWeeks: Number(body.durationWeeks || 8),
    })
    .select("*")
    .single();

  if (pErr || !plan) return c.json({ message: pErr?.message || "Lỗi tạo lịch tập" }, 500);

  for (let i = 0; i < (body.days || []).length; i++) {
    const d = body.days[i];
    const { data: dayRow } = await sb
      .from("WorkoutDays")
      .insert({
        planId: plan.planId,
        dayName: d.dayName,
        order: i + 1,
        weekDay: d.weekDay ?? null,
      })
      .select("dayId")
      .single();

    if (dayRow && Array.isArray(d.exercises)) {
      const cfgRows = d.exercises.map((ex: any, idx: number) => ({
        dayId: dayRow.dayId,
        exerciseId: Number(ex.exerciseId),
        sets: Number(ex.sets || 3),
        reps: Number(ex.reps || 10),
        restTime: Number(ex.restTime || 60),
        order: idx + 1,
      }));
      if (cfgRows.length) await sb.from("ExerciseConfigs").insert(cfgRows);
    }
  }

  await sb.from("GymUserWorkoutPlans").update({ status: "CANCELLED" }).eq("profileId", profileId).eq("status", "ACTIVE");
  await sb.from("GymUserWorkoutPlans").insert({
    profileId,
    planId: plan.planId,
    status: "ACTIVE",
    startedAt: new Date().toISOString().slice(0, 10),
  });

  return c.json({ message: "Tạo lịch tập cá nhân thành công", data: { planId: plan.planId } }, 201);
});

// PUT /api/user/:profileId/plans/:planId (update custom plan owned by user)
userRoutes.put("/:profileId/plans/:planId", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const planId = Number(c.req.param("planId"));
  const body = await c.req.json();
  const sb = getSupabaseAdmin();

  const { data: user } = await sb.from("GymUsers").select("accountId").eq("profileId", profileId).maybeSingle();
  if (!user) return c.json({ message: "Không tìm thấy người dùng" }, 404);

  const { data: existing } = await sb
    .from("WorkoutPlans")
    .select("planId, creatorId, isTemplate")
    .eq("planId", planId)
    .maybeSingle();
  if (!existing) return c.json({ message: "Không tìm thấy lịch tập" }, 404);
  if (existing.isTemplate || Number(existing.creatorId) !== Number(user.accountId)) {
    return c.json({ message: "Bạn chỉ có thể chỉnh sửa lịch tập cá nhân do mình tạo" }, 403);
  }

  const { error: uErr } = await sb
    .from("WorkoutPlans")
    .update({
      title: String(body.title || "").trim(),
      description: body.description != null ? String(body.description).trim() : "",
      level: body.level || "BEGINNER",
      durationWeeks: Number(body.durationWeeks || 8),
    })
    .eq("planId", planId);
  if (uErr) return c.json({ message: uErr.message || "Lỗi cập nhật lịch tập" }, 500);

  if (Array.isArray(body.days)) {
    await sb.from("WorkoutDays").delete().eq("planId", planId);
    for (let i = 0; i < body.days.length; i++) {
      const d = body.days[i];
      const { data: dayRow } = await sb
        .from("WorkoutDays")
        .insert({
          planId,
          dayName: String(d.dayName || `Ngày ${i + 1}`).trim(),
          order: i + 1,
          weekDay: d.weekDay ?? null,
        })
        .select("dayId")
        .single();
      if (dayRow && Array.isArray(d.exercises)) {
        const cfgRows = d.exercises.map((ex: any, idx: number) => ({
          dayId: dayRow.dayId,
          exerciseId: Number(ex.exerciseId),
          sets: Number(ex.sets || 3),
          reps: Number(ex.reps || 10),
          restTime: Number(ex.restTime || 60),
          order: idx + 1,
        }));
        if (cfgRows.length) await sb.from("ExerciseConfigs").insert(cfgRows);
      }
    }
  }

  return c.json({ message: "Cập nhật lịch tập cá nhân thành công", data: { planId } });
});

// DELETE /api/user/:profileId/plans/:planId (delete custom plan owned by user)
userRoutes.delete("/:profileId/plans/:planId", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const planId = Number(c.req.param("planId"));
  const sb = getSupabaseAdmin();

  const { data: user } = await sb.from("GymUsers").select("accountId").eq("profileId", profileId).maybeSingle();
  if (!user) return c.json({ message: "Không tìm thấy người dùng" }, 404);

  const { data: existing } = await sb
    .from("WorkoutPlans")
    .select("planId, creatorId, isTemplate")
    .eq("planId", planId)
    .maybeSingle();
  if (!existing) return c.json({ message: "Không tìm thấy lịch tập" }, 404);
  if (existing.isTemplate || Number(existing.creatorId) !== Number(user.accountId)) {
    return c.json({ message: "Bạn chỉ có thể xóa lịch tập cá nhân do mình tạo" }, 403);
  }

  const { error: dErr } = await sb.from("WorkoutPlans").delete().eq("planId", planId);
  if (dErr) return c.json({ message: dErr.message || "Không thể xóa lịch tập" }, 500);
  return c.json({ message: "Đã xóa lịch tập cá nhân", data: { deletedPlanId: planId } });
});

// Helper to load full WorkoutDetail
async function loadWorkoutDetail(sb: ReturnType<typeof getSupabaseAdmin>, workoutSessionId: number) {
  const { data: session } = await sb
    .from("WorkoutSessions")
    .select("*, day:WorkoutDays(dayName, plan:WorkoutPlans(title))")
    .eq("workoutSessionId", workoutSessionId)
    .maybeSingle();

  if (!session) return null;

  const { data: performed } = await sb
    .from("PerformedExercises")
    .select("*, sets:ExerciseSets(*)")
    .eq("workoutSessionId", workoutSessionId)
    .order("performedExerciseId", { ascending: true });

  const { data: configs } = session.dayId
    ? await sb.from("ExerciseConfigs").select("*").eq("dayId", session.dayId).order("order", { ascending: true })
    : { data: [] };

  const allExIds = [
    ...(performed || []).map((p) => p.exerciseId),
    ...(performed || []).map((p) => p.originalExerciseId).filter(Boolean),
    ...(configs || []).map((cf) => cf.exerciseId),
  ];
  const exMap = await buildEnrichedExercises(sb, allExIds);

  return {
    workoutSessionId: session.workoutSessionId,
    dayId: session.dayId,
    dayName: (session.day as any)?.dayName || null,
    planTitle: (session.day as any)?.plan?.title || null,
    startTime: session.startTime,
    endTime: session.endTime,
    totalDuration: session.totalDuration,
    status: session.status,
    prescription: (configs || []).map((cf) => {
      const ex = exMap.get(cf.exerciseId);
      return {
        configId: cf.configId,
        exerciseId: cf.exerciseId,
        exerciseName: ex?.name || "",
        instructions: ex?.instructions || null,
        cautions: ex?.cautions || null,
        sets: cf.sets,
        reps: cf.reps,
        restTime: cf.restTime,
        primaryMuscles: ex?.primaryMuscles || null,
        equipment: ex?.equipment || null,
        preview: ex?.preview || null,
      };
    }),
    exercises: (performed || []).map((p: any) => {
      const ex = exMap.get(p.exerciseId);
      const orig = p.originalExerciseId ? exMap.get(p.originalExerciseId) : null;
      return {
        performedExerciseId: p.performedExerciseId,
        exerciseId: p.exerciseId,
        originalExerciseId: p.originalExerciseId,
        isSubstituted: p.isSubstituted,
        isActive: p.isActive,
        exerciseName: ex?.name || "",
        originalExerciseName: orig?.name || null,
        description: ex?.description || null,
        instructions: ex?.instructions || null,
        cautions: ex?.cautions || null,
        difficulty: ex?.difficulty || null,
        preview: ex?.preview || null,
        primaryMuscles: ex?.primaryMuscles || null,
        equipment: ex?.equipment || null,
        isCompleted: p.isCompleted,
        sets: (p.sets || []).sort((a: any, b: any) => a.setNumber - b.setNumber),
      };
    }),
  };
}

// GET /api/user/:profileId/active-session
userRoutes.get("/:profileId/active-session", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();
  const { data: sess } = await sb
    .from("WorkoutSessions")
    .select("workoutSessionId")
    .eq("profileId", profileId)
    .eq("status", "IN_PROGRESS")
    .order("startTime", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!sess) return c.json({ data: null });
  const detail = await loadWorkoutDetail(sb, sess.workoutSessionId);
  return c.json({ data: detail });
});

// POST /api/user/:profileId/workout-sessions
userRoutes.post("/:profileId/workout-sessions", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const body = await c.req.json().catch(() => ({}));
  const sb = getSupabaseAdmin();

  const { data: created, error } = await sb
    .from("WorkoutSessions")
    .insert({
      profileId,
      dayId: body.dayId ? Number(body.dayId) : null,
      startTime: new Date().toISOString(),
      status: "IN_PROGRESS",
    })
    .select("*")
    .single();

  if (error || !created) return c.json({ message: error?.message || "Không thể bắt đầu buổi tập" }, 500);
  return c.json({ data: created }, 201);
});

// POST /api/user/:profileId/workout-sessions/:sessionId/exercises
userRoutes.post("/:profileId/workout-sessions/:sessionId/exercises", async (c) => {
  const sessionId = Number(c.req.param("sessionId"));
  const { exerciseId, originalExerciseId } = await c.req.json();
  const sb = getSupabaseAdmin();

  const isSubstituted = Boolean(originalExerciseId && Number(originalExerciseId) !== Number(exerciseId));
  if (isSubstituted) {
    await sb
      .from("PerformedExercises")
      .update({ isActive: false })
      .eq("workoutSessionId", sessionId)
      .or(`exerciseId.eq.${originalExerciseId},originalExerciseId.eq.${originalExerciseId}`);
  }

  const { data, error } = await sb
    .from("PerformedExercises")
    .insert({
      workoutSessionId: sessionId,
      exerciseId: Number(exerciseId),
      originalExerciseId: originalExerciseId ? Number(originalExerciseId) : null,
      isSubstituted,
      isActive: true,
      isCompleted: false,
    })
    .select("*")
    .single();

  if (error) return c.json({ message: error.message }, 500);
  return c.json({ data }, 201);
});

// POST /api/user/:profileId/performed-exercises/:id/sets
userRoutes.post("/:profileId/performed-exercises/:id/sets", async (c) => {
  const performedExerciseId = Number(c.req.param("id"));
  const { setNumber, weight, reps, preValue } = await c.req.json();
  const sb = getSupabaseAdmin();

  const { data, error } = await sb
    .from("ExerciseSets")
    .upsert(
      {
        performedExerciseId,
        setNumber: Number(setNumber),
        weight: weight != null ? Number(weight) : null,
        reps: reps != null ? Number(reps) : null,
        preValue: preValue != null ? Number(preValue) : null,
      },
      { onConflict: "performedExerciseId,setNumber" },
    )
    .select("*")
    .single();

  if (error) return c.json({ message: error.message }, 500);
  return c.json({ data }, 201);
});

// PUT /api/user/:profileId/exercise-sets/:setId
userRoutes.put("/:profileId/exercise-sets/:setId", async (c) => {
  const setId = Number(c.req.param("setId"));
  const { weight, reps } = await c.req.json();
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("ExerciseSets")
    .update({ weight: Number(weight), reps: Number(reps) })
    .eq("setId", setId)
    .select("*")
    .single();
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ data });
});

// DELETE /api/user/:profileId/exercise-sets/:setId
userRoutes.delete("/:profileId/exercise-sets/:setId", async (c) => {
  const setId = Number(c.req.param("setId"));
  const sb = getSupabaseAdmin();
  const { error } = await sb.from("ExerciseSets").delete().eq("setId", setId);
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Đã xóa hiệp tập" });
});

// PUT /api/user/:profileId/performed-exercises/:id/complete
userRoutes.put("/:profileId/performed-exercises/:id/complete", async (c) => {
  const id = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  await sb.from("PerformedExercises").update({ isCompleted: true }).eq("performedExerciseId", id);
  return c.json({ message: "Đã hoàn thành bài tập" });
});

// PUT /api/user/:profileId/workout-sessions/:id/complete
userRoutes.put("/:profileId/workout-sessions/:id/complete", async (c) => {
  const id = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  const { data: sess } = await sb.from("WorkoutSessions").select("startTime").eq("workoutSessionId", id).single();
  const endTime = new Date();
  const totalDuration = sess?.startTime
    ? Math.max(1, Math.round((endTime.getTime() - new Date(sess.startTime).getTime()) / 60000))
    : 0;
  await sb
    .from("WorkoutSessions")
    .update({ status: "COMPLETED", endTime: endTime.toISOString(), totalDuration })
    .eq("workoutSessionId", id);
  return c.json({ message: "Hoàn thành buổi tập" });
});

// PUT /api/user/:profileId/workout-sessions/:id/cancel
userRoutes.put("/:profileId/workout-sessions/:id/cancel", async (c) => {
  const id = Number(c.req.param("id"));
  const sb = getSupabaseAdmin();
  await sb.from("WorkoutSessions").update({ status: "CANCELLED", endTime: new Date().toISOString() }).eq("workoutSessionId", id);
  return c.json({ message: "Đã hủy buổi tập" });
});

// GET /api/user/:profileId/exercises/:exerciseId/previous-performance
userRoutes.get("/:profileId/exercises/:exerciseId/previous-performance", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const exerciseId = Number(c.req.param("exerciseId"));
  const sb = getSupabaseAdmin();

  const { data: sessions } = await sb
    .from("WorkoutSessions")
    .select("workoutSessionId")
    .eq("profileId", profileId)
    .eq("status", "COMPLETED")
    .order("startTime", { ascending: false })
    .limit(10);

  const sessionIds = (sessions || []).map((s) => s.workoutSessionId);
  if (sessionIds.length === 0) return c.json({ data: [] });

  const { data: perf } = await sb
    .from("PerformedExercises")
    .select("performedExerciseId, sets:ExerciseSets(setNumber, weight, reps)")
    .in("workoutSessionId", sessionIds)
    .eq("exerciseId", exerciseId)
    .order("performedExerciseId", { ascending: false })
    .limit(1)
    .maybeSingle();

  const sets = ((perf as any)?.sets || []).sort((a: any, b: any) => a.setNumber - b.setNumber);
  return c.json({ data: sets });
});

// GET /api/user/:profileId/exercises/:exerciseId/alternatives
userRoutes.get("/:profileId/exercises/:exerciseId/alternatives", async (c) => {
  const exerciseId = Number(c.req.param("exerciseId"));
  const sb = getSupabaseAdmin();

  const { data: alts } = await sb
    .from("ExerciseAlternatives")
    .select("*")
    .eq("exerciseId", exerciseId)
    .order("priority", { ascending: true });

  const altIds = (alts || []).map((a) => a.alternativeExerciseId);
  const exMap = await buildEnrichedExercises(sb, altIds);

  const result = (alts || []).map((a) => {
    const ex = exMap.get(a.alternativeExerciseId);
    return {
      alternativeId: a.alternativeId,
      originalExerciseId: a.exerciseId,
      alternativeExerciseId: a.alternativeExerciseId,
      exerciseId: a.alternativeExerciseId,
      name: ex?.name || "",
      exerciseName: ex?.name || "",
      description: ex?.description || null,
      difficulty: ex?.difficulty || null,
      preview: ex?.preview || null,
      videoUrl: ex?.media?.find((m: any) => m.mediaType === "VIDEO")?.mediaUrl || null,
      primaryMuscles: ex?.primaryMuscles || null,
      secondaryMuscles: ex?.secondaryMuscles || null,
      equipment: ex?.equipment || null,
      priority: a.priority,
      note: a.note,
    };
  });

  return c.json({ data: result });
});

// GET /api/user/:profileId/progress-summary
userRoutes.get("/:profileId/progress-summary", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();

  const { data: sessions } = await sb
    .from("WorkoutSessions")
    .select("workoutSessionId, startTime")
    .eq("profileId", profileId)
    .eq("status", "COMPLETED")
    .order("startTime", { ascending: false });

  const list = sessions || [];
  const sessionIds = list.map((s) => s.workoutSessionId);
  let totalVolumeKg = 0;

  if (sessionIds.length > 0) {
    const { data: perf } = await sb
      .from("PerformedExercises")
      .select("sets:ExerciseSets(weight, reps)")
      .in("workoutSessionId", sessionIds);
    for (const p of perf || []) {
      for (const s of (p as any).sets || []) {
        totalVolumeKg += Number(s.weight || 0) * Number(s.reps || 0);
      }
    }
  }

  // Tính chuỗi ngày tập liên tiếp thực tế (tính theo ngày duy nhất, neo ở hôm nay hoặc hôm qua)
  const dayKeys = Array.from(
    new Set(
      list
        .map((s) => (s.startTime ? new Date(s.startTime).toISOString().slice(0, 10) : ""))
        .filter(Boolean)
    )
  ).sort((a, b) => b.localeCompare(a));

  let currentStreak = 0;
  if (dayKeys.length > 0) {
    const todayIso = new Date().toISOString().slice(0, 10);
    const yesterday = new Date();
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yesterdayIso = yesterday.toISOString().slice(0, 10);

    if (dayKeys[0] === todayIso || dayKeys[0] === yesterdayIso) {
      currentStreak = 1;
      let cursor = new Date(`${dayKeys[0]}T00:00:00.000Z`);
      for (let i = 1; i < dayKeys.length; i++) {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        const expected = cursor.toISOString().slice(0, 10);
        if (dayKeys[i] === expected) {
          currentStreak++;
        } else {
          break;
        }
      }
    }
  }

  return c.json({
    data: {
      totalSessions: list.length,
      totalVolumeTon: Number((totalVolumeKg / 1000).toFixed(2)),
      currentStreak,
    },
  });
});

// GET /api/user/:profileId/personal-records
userRoutes.get("/:profileId/personal-records", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const sb = getSupabaseAdmin();

  const { data: sessions } = await sb
    .from("WorkoutSessions")
    .select("workoutSessionId, startTime")
    .eq("profileId", profileId)
    .eq("status", "COMPLETED");

  const sessionMap = new Map((sessions || []).map((s) => [s.workoutSessionId, s.startTime]));
  const sessionIds = Array.from(sessionMap.keys());
  if (sessionIds.length === 0) return c.json({ data: [] });

  const { data: perf } = await sb
    .from("PerformedExercises")
    .select("exerciseId, workoutSessionId, exercise:Exercises(name), sets:ExerciseSets(weight, reps)")
    .in("workoutSessionId", sessionIds);

  const prMap = new Map<
    number,
    {
      exerciseId: number;
      exerciseName: string;
      maxWeight: number;
      maxReps: number;
      e1rm: number;
      latestWorkout: string;
      achievedAt: string;
    }
  >();
  for (const p of perf || []) {
    const sets = (p as any).sets || [];
    const dt = sessionMap.get(p.workoutSessionId) || "";
    for (const st of sets) {
      const w = Number(st.weight || 0);
      const r = Number(st.reps || 0);
      if (w <= 0) continue;
      const e1rm = r > 1 ? Number((w * (1 + r / 30)).toFixed(1)) : w;
      const prev = prMap.get(p.exerciseId);
      if (!prev) {
        prMap.set(p.exerciseId, {
          exerciseId: p.exerciseId,
          exerciseName: (p.exercise as any)?.name || "",
          maxWeight: w,
          maxReps: r,
          e1rm,
          latestWorkout: dt,
          achievedAt: dt,
        });
      } else {
        if (w > prev.maxWeight || (w === prev.maxWeight && r > prev.maxReps)) {
          prev.maxWeight = w;
          prev.maxReps = r;
          prev.achievedAt = dt;
        }
        if (e1rm > prev.e1rm) {
          prev.e1rm = e1rm;
        }
        if (dt && (!prev.latestWorkout || dt > prev.latestWorkout)) {
          prev.latestWorkout = dt;
        }
      }
    }
  }

  return c.json({
    data: Array.from(prMap.values()).sort((a, b) => b.e1rm - a.e1rm || b.maxWeight - a.maxWeight),
  });
});

// GET /api/user/:profileId/workout-history
userRoutes.get("/:profileId/workout-history", async (c) => {
  const profileId = Number(c.req.param("profileId"));
  const period = (c.req.query("period") || "ALL").toUpperCase();
  const sb = getSupabaseAdmin();

  let query = sb
    .from("WorkoutSessions")
    .select("*, day:WorkoutDays(dayName, plan:WorkoutPlans(title)), performed:PerformedExercises(performedExerciseId, sets:ExerciseSets(weight, reps))")
    .eq("profileId", profileId)
    .eq("status", "COMPLETED")
    .order("startTime", { ascending: false });

  if (period === "WEEK") {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    query = query.gte("startTime", d.toISOString());
  } else if (period === "MONTH") {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    query = query.gte("startTime", d.toISOString());
  }

  const { data, error } = await query;
  if (error) return c.json({ message: error.message }, 500);

  const history = (data || []).map((s: any) => {
    let vol = 0;
    for (const p of s.performed || []) {
      for (const st of p.sets || []) vol += Number(st.weight || 0) * Number(st.reps || 0);
    }
    return {
      workoutSessionId: s.workoutSessionId,
      dayName: s.day?.dayName || null,
      planTitle: s.day?.plan?.title || null,
      startTime: s.startTime,
      endTime: s.endTime,
      totalDuration: s.totalDuration,
      totalExercises: (s.performed || []).length,
      totalVolume: Number(vol.toFixed(1)),
    };
  });

  return c.json({ data: history });
});

// GET /api/user/:profileId/workout-history/:sessionId
userRoutes.get("/:profileId/workout-history/:sessionId", async (c) => {
  const sessionId = Number(c.req.param("sessionId"));
  const sb = getSupabaseAdmin();
  const detail = await loadWorkoutDetail(sb, sessionId);
  if (!detail) return c.json({ message: "Không tìm thấy buổi tập" }, 404);
  return c.json({ data: detail });
});
