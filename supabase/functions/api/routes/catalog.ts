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

  return c.json({ data: list });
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
  return c.json({ data: templates });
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
    ? await sb.from("ExerciseConfigs").select("*, ex:Exercises(name, instructions, cautions)").in("dayId", dayIds).order("order", { ascending: true })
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
          exerciseId: cf.exerciseId,
          exerciseName: cf.ex?.name || "",
          instructions: cf.ex?.instructions || null,
          cautions: cf.ex?.cautions || null,
          sets: cf.sets,
          reps: cf.reps,
          restTime: cf.restTime,
        })),
    })),
  });
}

catalogRoutes.get("/workoutplans/:id/detail", getPlanDetailHandler);
catalogRoutes.get("/api/workout-plans/:id/detail", getPlanDetailHandler);
catalogRoutes.get("/api/workoutplans/:id/detail", getPlanDetailHandler);

// ==================== MUSCLE GROUPS & EQUIPMENT ====================
catalogRoutes.get("/musclegroups", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb.from("MuscleGroups").select("*").order("groupId", { ascending: true });
  return c.json(data || []);
});

catalogRoutes.get("/equipment", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb.from("Equipment").select("*").order("equipmentId", { ascending: true });
  return c.json(data || []);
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
catalogRoutes.get("/api/dashboard/summary", async (c) => {
  const sb = getSupabaseAdmin();
  const [usersRes, exRes, plansRes, sessionsRes] = await Promise.all([
    sb.from("GymUsers").select("profileId", { count: "exact", head: true }),
    sb.from("Exercises").select("exerciseId", { count: "exact", head: true }),
    sb.from("WorkoutPlans").select("planId", { count: "exact", head: true }).eq("isTemplate", true),
    sb.from("WorkoutSessions").select("workoutSessionId", { count: "exact", head: true }).eq("status", "COMPLETED"),
  ]);
  return c.json({
    totalUsers: usersRes.count || 0,
    totalExercises: exRes.count || 0,
    totalTemplates: plansRes.count || 0,
    totalCompletedSessions: sessionsRes.count || 0,
  });
});

catalogRoutes.get("/api/dashboard/recent-users", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("GymUsers")
    .select("profileId, fullName, level, status, account:Accounts(email, createdAt)")
    .order("profileId", { ascending: false })
    .limit(5);
  return c.json(
    (data || []).map((u: any) => ({
      profileId: u.profileId,
      fullName: u.fullName,
      level: u.level,
      status: u.status,
      email: u.account?.email,
      createdAt: u.account?.createdAt,
    })),
  );
});

catalogRoutes.get("/api/dashboard/recent-workout-templates", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb
    .from("WorkoutPlans")
    .select("planId, title, level, goal, createdAt, days:WorkoutDays(dayId)")
    .eq("isTemplate", true)
    .order("createdAt", { ascending: false })
    .limit(5);
  return c.json(
    (data || []).map((p: any) => ({
      planId: p.planId,
      title: p.title,
      level: p.level,
      goal: p.goal,
      createdAt: p.createdAt,
      totalDays: (p.days || []).length,
    })),
  );
});

catalogRoutes.get("/api/dashboard/user-growth", async (c) => {
  return c.json([]);
});

catalogRoutes.get("/api/dashboard/workout-activity", async (c) => {
  return c.json([]);
});

catalogRoutes.get("/api/dashboard/exercise-statistics", async (c) => {
  const sb = getSupabaseAdmin();
  const { data } = await sb.from("Exercises").select("exerciseId, name, difficulty").limit(10);
  return c.json(data || []);
});
