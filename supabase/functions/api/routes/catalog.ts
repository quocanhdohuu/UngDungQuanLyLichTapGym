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
