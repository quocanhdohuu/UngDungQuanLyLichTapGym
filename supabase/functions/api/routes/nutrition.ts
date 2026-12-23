import { Hono } from "hono";
import { getSupabaseAdmin } from "../lib/supabase.ts";
import { verifyToken } from "../lib/session.ts";
import { analyzeFoodWithGemini } from "../lib/gemini.ts";
import { uploadImageToCloudinary } from "../lib/cloudinary.ts";

export const nutritionRoutes = new Hono();

async function getOptionalProfileId(c: { req: { header: (name: string) => string | undefined } }): Promise<number | null> {
  const auth = c.req.header("Authorization") || "";
  if (auth.startsWith("Bearer ")) {
    const session = await verifyToken(auth.slice(7));
    if (session?.profileId) return session.profileId;
  }
  return null;
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

// 1. POST /api/nutrition/analyze-image
nutritionRoutes.post("/analyze-image", async (c) => {
  const tStart = performance.now();
  try {
    const contentType = c.req.header("content-type") || "";
    let imageBase64 = "";
    let mimeType = "image/jpeg";

    if (contentType.includes("multipart/form-data")) {
      const form = await c.req.formData();
      const file = form.get("image");
      if (file instanceof File) {
        mimeType = file.type || "image/jpeg";
        const bytes = new Uint8Array(await file.arrayBuffer());
        imageBase64 = uint8ToBase64(bytes);
      }
    } else {
      const body = await c.req.json().catch(() => ({}));
      const raw = body.imageBase64 || body.image || "";
      const match = String(raw).match(/^data:([A-Za-z-+/]+);base64,(.+)$/);
      if (match) {
        mimeType = match[1];
        imageBase64 = match[2];
      } else {
        imageBase64 = String(raw);
        mimeType = body.mimeType || "image/jpeg";
      }
    }

    if (!imageBase64) {
      return c.json(
        { message: "Vui lòng đính kèm file ảnh suất ăn (field: image hoặc imageBase64)." },
        400,
      );
    }

    const sb = getSupabaseAdmin();
    const { data: catalogRows, error: catErr } = await sb
      .from("NutritionIngredients")
      .select("ingredientId, code, nameVi, nameEn, category, kcalPerGram, proteinPerGram, carbPerGram, fatPerGram, servingSizeGrams, isAiSupported")
      .eq("isAiSupported", true);

    if (catErr) {
      return c.json({ message: "Lỗi đọc danh mục nguyên liệu: " + catErr.message }, 500);
    }

    const catalog = catalogRows || [];
    const { predictions, modelUsed, dishSummary } = await analyzeFoodWithGemini(
      imageBase64,
      mimeType,
      catalog.map((r) => ({
        code: r.code,
        nameVi: r.nameVi,
        nameEn: r.nameEn,
        category: r.category,
        servingSizeGrams: Number(r.servingSizeGrams || 100),
      })),
    );

    const dbMap = new Map(catalog.map((item) => [item.code, item]));
    let totalEstKcal = 0;
    let totalEstProtein = 0;
    let totalEstCarb = 0;
    let totalEstFat = 0;

    const enrichedPredictions = predictions.map((p) => {
      const ing = dbMap.get(p.code);
      const estGrams = Number(p.estimated_grams) || (ing ? Number(ing.servingSizeGrams) : 100);
      const kcalPerG = ing ? Number(ing.kcalPerGram) : 1.5;
      const pPerG = ing ? Number(ing.proteinPerGram) : 0.1;
      const cPerG = ing ? Number(ing.carbPerGram) : 0.2;
      const fPerG = ing ? Number(ing.fatPerGram) : 0.05;

      const calculatedKcal = Number((estGrams * kcalPerG).toFixed(1));
      const calculatedProtein = Number((estGrams * pPerG).toFixed(1));
      const calculatedCarb = Number((estGrams * cPerG).toFixed(1));
      const calculatedFat = Number((estGrams * fPerG).toFixed(1));

      totalEstKcal += calculatedKcal;
      totalEstProtein += calculatedProtein;
      totalEstCarb += calculatedCarb;
      totalEstFat += calculatedFat;

      return {
        ingredientId: ing ? ing.ingredientId : null,
        code: p.code,
        nameVi: ing ? ing.nameVi : p.name_vi,
        nameEn: ing ? ing.nameEn : null,
        category: ing ? ing.category : p.category,
        confidence: Number((p.confidence || 0.9).toFixed(3)),
        estimatedGrams: estGrams,
        servingSizeGrams: ing ? Number(ing.servingSizeGrams) : 100,
        kcalPerGram: kcalPerG,
        proteinPerGram: pPerG,
        carbPerGram: cPerG,
        fatPerGram: fPerG,
        calculatedKcal,
        calculatedProtein,
        calculatedCarb,
        calculatedFat,
      };
    });

    const inferenceTimeMs = Number((performance.now() - tStart).toFixed(1));
    return c.json({
      status: enrichedPredictions.length > 0 ? "success" : "unrecognized",
      engine: `gemini_vision_${modelUsed}`,
      dishSummary: dishSummary || null,
      inferenceTimeMs,
      totalDetected: enrichedPredictions.length,
      summary: {
        totalKcal: Number(totalEstKcal.toFixed(1)),
        totalProtein: Number(totalEstProtein.toFixed(1)),
        totalCarb: Number(totalEstCarb.toFixed(1)),
        totalFat: Number(totalEstFat.toFixed(1)),
      },
      predictions: enrichedPredictions,
    });
  } catch (err) {
    console.error("[nutrition.analyzeImage] Error:", err);
    return c.json(
      { message: "Lỗi phân tích hình ảnh món ăn: " + (err instanceof Error ? err.message : String(err)) },
      500,
    );
  }
});

// 2. POST /api/nutrition/log-meal
nutritionRoutes.post("/log-meal", async (c) => {
  try {
    const tokenProfileId = await getOptionalProfileId(c);
    const contentType = c.req.header("content-type") || "";
    let body: Record<string, unknown> = {};
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const form = await c.req.formData();
      for (const [k, v] of form.entries()) {
        if (v instanceof File) {
          if (k === "image") uploadedFile = v;
        } else {
          body[k] = v;
        }
      }
    } else {
      body = await c.req.json();
    }

    const profileId = tokenProfileId || Number(body.profileId);
    if (!profileId) {
      return c.json({ message: "Thiếu thông tin profileId người dùng." }, 400);
    }

    let items = body.items as unknown[];
    if (typeof items === "string") {
      try {
        items = JSON.parse(items);
      } catch {
        return c.json({ message: "Định dạng danh sách nguyên liệu (items) không hợp lệ." }, 400);
      }
    }
    const isQuickAdd = Boolean(body.quickAdd) && (!Array.isArray(items) || items.length === 0);
    if (!isQuickAdd && (!Array.isArray(items) || items.length === 0)) {
      return c.json({ message: "Bữa ăn phải có ít nhất 1 nguyên liệu." }, 400);
    }

    let imageUrl = (body.imageUrl as string) || null;
    if (uploadedFile) {
      const bytes = new Uint8Array(await uploadedFile.arrayBuffer());
      const uploaded = await uploadImageToCloudinary(bytes, uploadedFile.type || "image/jpeg");
      if (uploaded) imageUrl = uploaded.url;
    }

    const sb = getSupabaseAdmin();
    let totalKcal = Number(body.totalKcal || 0);
    let totalProtein = Number(body.totalProtein || 0);
    let totalCarb = Number(body.totalCarb || 0);
    let totalFat = Number(body.totalFat || 0);
    let preparedItems: any[] = [];

    if (!isQuickAdd) {
      const ingredientIds = items.map((i: any) => Number(i.ingredientId)).filter(Boolean);
      const { data: ingRows } = await sb
        .from("NutritionIngredients")
        .select("*")
        .in("ingredientId", ingredientIds);

      const ingMap = new Map((ingRows || []).map((r) => [r.ingredientId, r]));
      totalKcal = 0;
      totalProtein = 0;
      totalCarb = 0;
      totalFat = 0;

      preparedItems = items.map((raw: any) => {
        const ing = ingMap.get(Number(raw.ingredientId));
        const grams = Number(raw.userFinalGrams ?? raw.grams ?? raw.estimatedGrams ?? 100);
        const kcal = Number((grams * (ing ? Number(ing.kcalPerGram) : Number(raw.kcalPerGram || 0))).toFixed(2));
        const protein = Number((grams * (ing ? Number(ing.proteinPerGram) : Number(raw.proteinPerGram || 0))).toFixed(2));
        const carb = Number((grams * (ing ? Number(ing.carbPerGram) : Number(raw.carbPerGram || 0))).toFixed(2));
        const fat = Number((grams * (ing ? Number(ing.fatPerGram) : Number(raw.fatPerGram || 0))).toFixed(2));

        totalKcal += kcal;
        totalProtein += protein;
        totalCarb += carb;
        totalFat += fat;

        return {
          ingredientId: Number(raw.ingredientId),
          aiConfidence: raw.aiConfidence != null ? Number(raw.aiConfidence) : null,
          aiEstimatedGrams: raw.aiEstimatedGrams != null ? Number(raw.aiEstimatedGrams) : null,
          userFinalGrams: grams,
          calculatedKcal: kcal,
          calculatedProtein: protein,
          calculatedCarb: carb,
          calculatedFat: fat,
        };
      });
    } else if (totalKcal <= 0 && totalProtein <= 0 && totalCarb <= 0 && totalFat <= 0) {
      return c.json({ message: "Vui lòng nhập lượng Kcal hoặc Macro lớn hơn 0." }, 400);
    }

    const mealDate = (body.mealDate as string) || new Date().toISOString().slice(0, 10);
    const mealType = (body.mealType as string) || "LUNCH";

    const { data: mealLog, error: logErr } = await sb
      .from("NutritionMealLogs")
      .insert({
        profileId,
        mealType,
        mealDate,
        imageUrl,
        totalKcal: Number(totalKcal.toFixed(2)),
        totalProtein: Number(totalProtein.toFixed(2)),
        totalCarb: Number(totalCarb.toFixed(2)),
        totalFat: Number(totalFat.toFixed(2)),
        note: (body.note as string) || null,
      })
      .select("*")
      .single();

    if (logErr || !mealLog) {
      return c.json({ message: "Không thể lưu nhật ký bữa ăn: " + logErr?.message }, 500);
    }

    if (preparedItems.length > 0) {
      const itemsToInsert = preparedItems.map((it) => ({ ...it, mealLogId: mealLog.mealLogId }));
      await sb.from("NutritionMealLogItems").insert(itemsToInsert);
    }

    return c.json({ message: "Đã lưu nhật ký bữa ăn thành công", data: mealLog }, 201);
  } catch (err) {
    return c.json({ message: err instanceof Error ? err.message : "Lỗi lưu bữa ăn" }, 500);
  }
});

const ALLOWED_CATEGORIES = new Set([
  "PROTEIN",
  "CARB",
  "FAT",
  "VEG",
  "FRUIT",
  "DAIRY",
  "BEVERAGE",
  "OTHER",
]);

function validateIngredientBody(body: Record<string, unknown> = {}) {
  const code = String(body.code || "").trim();
  const nameVi = String(body.nameVi || "").trim();
  const nameEn = body.nameEn != null ? String(body.nameEn).trim() : null;
  const category = String(body.category || "OTHER").trim().toUpperCase();
  const kcalPerGram = Number(body.kcalPerGram);
  const proteinPerGram = Number(body.proteinPerGram);
  const carbPerGram = Number(body.carbPerGram);
  const fatPerGram = Number(body.fatPerGram);
  const servingSizeGrams =
    body.servingSizeGrams !== undefined && body.servingSizeGrams !== ""
      ? Number(body.servingSizeGrams)
      : 100;
  const isAiSupported =
    body.isAiSupported === undefined ? true : Boolean(body.isAiSupported);

  if (!code) return { error: "Mã code nguyên liệu không được để trống." };
  if (!/^[a-zA-Z0-9_-]{1,50}$/.test(code)) {
    return { error: "Mã code chỉ gồm chữ cái, số, dấu gạch dưới (_) hoặc gạch ngang (-), tối đa 50 ký tự." };
  }
  if (!nameVi) return { error: "Tên tiếng Việt không được để trống." };
  if (!ALLOWED_CATEGORIES.has(category)) return { error: "Nhóm dinh dưỡng không hợp lệ." };

  for (const [label, val] of [
    ["Kcal/gram", kcalPerGram],
    ["Protein/gram", proteinPerGram],
    ["Carb/gram", carbPerGram],
    ["Fat/gram", fatPerGram],
  ] as const) {
    if (!Number.isFinite(val) || val < 0 || val > 99.9999) {
      return { error: `${label} phải là số từ 0 đến 99.9999.` };
    }
  }
  if (!Number.isFinite(servingSizeGrams) || servingSizeGrams <= 0 || servingSizeGrams > 9999.99) {
    return { error: "Khẩu phần gợi ý (gram) phải lớn hơn 0 và tối đa 9999.99." };
  }

  return {
    data: {
      code,
      nameVi,
      nameEn: nameEn || null,
      category,
      kcalPerGram: Number(kcalPerGram.toFixed(4)),
      proteinPerGram: Number(proteinPerGram.toFixed(4)),
      carbPerGram: Number(carbPerGram.toFixed(4)),
      fatPerGram: Number(fatPerGram.toFixed(4)),
      servingSizeGrams: Number(servingSizeGrams.toFixed(2)),
      isAiSupported,
    },
  };
}

const normalizeVi = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase();

// 3. GET /api/nutrition/ingredients
nutritionRoutes.get("/ingredients", async (c) => {
  const search = (c.req.query("q") || c.req.query("search") || "").trim();
  const category = (c.req.query("category") || "").trim();
  const aiParam = c.req.query("isAiSupported");
  const sb = getSupabaseAdmin();

  let query = sb.from("NutritionIngredients").select("*").order("ingredientId", { ascending: false });
  if (category && category !== "ALL") query = query.eq("category", category);
  if (aiParam === "true" || aiParam === "1") query = query.eq("isAiSupported", true);
  if (aiParam === "false" || aiParam === "0") query = query.eq("isAiSupported", false);

  const { data, error } = await query;
  if (error) return c.json({ message: error.message }, 500);

  const qNorm = normalizeVi(search);
  const filtered = qNorm
    ? (data || []).filter((item: any) =>
        normalizeVi(`${item.nameVi || ""} ${item.nameEn || ""} ${item.code || ""}`).includes(qNorm)
      )
    : data || [];

  return c.json({ status: "success", total: filtered.length, data: filtered });
});

nutritionRoutes.post("/ingredients", async (c) => {
  const body = await c.req.json().catch(() => ({}));
  const { error: valErr, data: payload } = validateIngredientBody(body);
  if (valErr || !payload) return c.json({ message: valErr }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb.from("NutritionIngredients").insert(payload).select("*").single();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Mã code thành phần dinh dưỡng đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  return c.json({ status: "success", message: "Thêm thành phần dinh dưỡng thành công.", data }, 201);
});

nutritionRoutes.put("/ingredients/:ingredientId", async (c) => {
  const ingredientId = Number(c.req.param("ingredientId"));
  const body = await c.req.json().catch(() => ({}));
  const { error: valErr, data: payload } = validateIngredientBody(body);
  if (valErr || !payload) return c.json({ message: valErr }, 400);

  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("NutritionIngredients")
    .update(payload)
    .eq("ingredientId", ingredientId)
    .select("*")
    .maybeSingle();
  if (error) {
    if (error.code === "23505") return c.json({ message: "Mã code thành phần dinh dưỡng đã tồn tại." }, 409);
    return c.json({ message: error.message }, 500);
  }
  if (!data) return c.json({ message: "Không tìm thấy thành phần dinh dưỡng để cập nhật." }, 404);
  return c.json({ status: "success", message: "Cập nhật thành phần dinh dưỡng thành công.", data });
});

nutritionRoutes.delete("/ingredients/:ingredientId", async (c) => {
  const ingredientId = Number(c.req.param("ingredientId"));
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("NutritionIngredients")
    .delete()
    .eq("ingredientId", ingredientId)
    .select("ingredientId");
  if (error) {
    if (error.code === "23503") {
      return c.json({ message: "Không thể xóa thành phần dinh dưỡng đang được sử dụng trong nhật ký bữa ăn." }, 409);
    }
    return c.json({ message: error.message }, 500);
  }
  if (!data || data.length === 0) return c.json({ message: "Không tìm thấy thành phần dinh dưỡng để xóa." }, 404);
  return c.json({ status: "success", message: "Xóa thành phần dinh dưỡng thành công." });
});

// 4. GET /api/nutrition/daily-summary
nutritionRoutes.get("/daily-summary", async (c) => {
  const tokenProfileId = await getOptionalProfileId(c);
  const profileId = tokenProfileId || Number(c.req.query("profileId"));
  const date = c.req.query("date") || new Date().toISOString().slice(0, 10);

  if (!profileId) return c.json({ message: "Thiếu profileId" }, 400);

  const sb = getSupabaseAdmin();
  const { data: meals, error } = await sb
    .from("NutritionMealLogs")
    .select(`*, items:NutritionMealLogItems(*, ingredient:NutritionIngredients(code, nameVi, nameEn, category))`)
    .eq("profileId", profileId)
    .eq("mealDate", date)
    .order("createdAt", { ascending: false });

  if (error) return c.json({ message: error.message }, 500);

  const list = (meals || []).map((m: any) => ({
    ...m,
    items: (m.items || []).map((it: any) => ({
      ...it,
      code: it.ingredient?.code || it.code || null,
      nameVi: it.ingredient?.nameVi || it.nameVi || "Nguyên liệu",
      nameEn: it.ingredient?.nameEn || it.nameEn || null,
      category: it.ingredient?.category || it.category || "OTHER",
    })),
  }));
  const summary = list.reduce(
    (acc, m) => ({
      totalKcal: Number((acc.totalKcal + Number(m.totalKcal || 0)).toFixed(1)),
      totalProtein: Number((acc.totalProtein + Number(m.totalProtein || 0)).toFixed(1)),
      totalCarb: Number((acc.totalCarb + Number(m.totalCarb || 0)).toFixed(1)),
      totalFat: Number((acc.totalFat + Number(m.totalFat || 0)).toFixed(1)),
      totalMeals: acc.totalMeals + 1,
      mealCount: acc.mealCount + 1,
    }),
    { totalKcal: 0, totalProtein: 0, totalCarb: 0, totalFat: 0, totalMeals: 0, mealCount: 0 },
  );

  return c.json({
    status: "success",
    data: { date, summary, meals: list },
  });
});

// 4b. GET /api/nutrition/range-summary?profileId=...&endDate=YYYY-MM-DD&days=7
nutritionRoutes.get("/range-summary", async (c) => {
  const tokenProfileId = await getOptionalProfileId(c);
  const profileId = tokenProfileId || Number(c.req.query("profileId"));
  const endDate = c.req.query("endDate") || new Date().toISOString().slice(0, 10);
  const days = Math.min(31, Math.max(1, Number(c.req.query("days") || 7)));

  if (!profileId) return c.json({ message: "Thiếu profileId" }, 400);

  const end = new Date(`${endDate}T00:00:00.000Z`);
  const dateList: string[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end);
    d.setUTCDate(end.getUTCDate() - i);
    dateList.push(d.toISOString().slice(0, 10));
  }
  const startDate = dateList[0];

  const sb = getSupabaseAdmin();
  const { data: meals, error } = await sb
    .from("NutritionMealLogs")
    .select("mealDate, totalKcal, totalProtein, totalCarb, totalFat")
    .eq("profileId", profileId)
    .gte("mealDate", startDate)
    .lte("mealDate", endDate);

  if (error) return c.json({ message: error.message }, 500);

  const byDate = new Map(
    dateList.map((dt) => [
      dt,
      { date: dt, totalKcal: 0, totalProtein: 0, totalCarb: 0, totalFat: 0, totalMeals: 0 },
    ])
  );
  for (const m of meals || []) {
    const bucket = byDate.get(String(m.mealDate).slice(0, 10));
    if (!bucket) continue;
    bucket.totalKcal = Number((bucket.totalKcal + Number(m.totalKcal || 0)).toFixed(1));
    bucket.totalProtein = Number((bucket.totalProtein + Number(m.totalProtein || 0)).toFixed(1));
    bucket.totalCarb = Number((bucket.totalCarb + Number(m.totalCarb || 0)).toFixed(1));
    bucket.totalFat = Number((bucket.totalFat + Number(m.totalFat || 0)).toFixed(1));
    bucket.totalMeals += 1;
  }

  return c.json({
    status: "success",
    data: {
      startDate,
      endDate,
      days: dateList.map((dt) => byDate.get(dt)!),
    },
  });
});

// 5. GET /api/nutrition/meal/:mealLogId
nutritionRoutes.get("/meal/:mealLogId", async (c) => {
  const mealLogId = Number(c.req.param("mealLogId"));
  const sb = getSupabaseAdmin();
  const { data, error } = await sb
    .from("NutritionMealLogs")
    .select(`*, items:NutritionMealLogItems(*, ingredient:NutritionIngredients(*))`)
    .eq("mealLogId", mealLogId)
    .maybeSingle();

  if (error) return c.json({ message: error.message }, 500);
  if (!data) return c.json({ message: "Không tìm thấy bữa ăn" }, 404);
  return c.json({ data });
});

// 5b. PUT /api/nutrition/meal/:mealLogId (sửa bữa ăn đã lưu)
nutritionRoutes.put("/meal/:mealLogId", async (c) => {
  try {
    const mealLogId = Number(c.req.param("mealLogId"));
    if (!Number.isInteger(mealLogId) || mealLogId <= 0) {
      return c.json({ message: "mealLogId không hợp lệ" }, 400);
    }
    const body = await c.req.json();
    const sb = getSupabaseAdmin();

    const { data: existing } = await sb
      .from("NutritionMealLogs")
      .select("mealLogId, profileId, mealType, mealDate, note")
      .eq("mealLogId", mealLogId)
      .maybeSingle();
    if (!existing) return c.json({ message: "Không tìm thấy bữa ăn để cập nhật" }, 404);

    const items = Array.isArray(body.items) ? body.items : null;
    let totalKcal = Number(body.totalKcal ?? 0);
    let totalProtein = Number(body.totalProtein ?? 0);
    let totalCarb = Number(body.totalCarb ?? 0);
    let totalFat = Number(body.totalFat ?? 0);
    let preparedItems: any[] = [];

    if (items && items.length > 0) {
      const ingredientIds = items.map((i: any) => Number(i.ingredientId)).filter(Boolean);
      const { data: ingRows } = await sb
        .from("NutritionIngredients")
        .select("*")
        .in("ingredientId", ingredientIds);
      const ingMap = new Map((ingRows || []).map((r) => [r.ingredientId, r]));

      totalKcal = 0;
      totalProtein = 0;
      totalCarb = 0;
      totalFat = 0;
      preparedItems = items.map((raw: any) => {
        const ing = ingMap.get(Number(raw.ingredientId));
        const grams = Number(raw.userFinalGrams ?? raw.grams ?? 100);
        const kcal = Number((grams * (ing ? Number(ing.kcalPerGram) : Number(raw.kcalPerGram || 0))).toFixed(2));
        const protein = Number((grams * (ing ? Number(ing.proteinPerGram) : Number(raw.proteinPerGram || 0))).toFixed(2));
        const carb = Number((grams * (ing ? Number(ing.carbPerGram) : Number(raw.carbPerGram || 0))).toFixed(2));
        const fat = Number((grams * (ing ? Number(ing.fatPerGram) : Number(raw.fatPerGram || 0))).toFixed(2));

        totalKcal += kcal;
        totalProtein += protein;
        totalCarb += carb;
        totalFat += fat;

        return {
          mealLogId,
          ingredientId: Number(raw.ingredientId),
          aiConfidence: raw.aiConfidence != null ? Number(raw.aiConfidence) : null,
          aiEstimatedGrams: raw.aiEstimatedGrams != null ? Number(raw.aiEstimatedGrams) : null,
          userFinalGrams: grams,
          calculatedKcal: kcal,
          calculatedProtein: protein,
          calculatedCarb: carb,
          calculatedFat: fat,
        };
      });

      await sb.from("NutritionMealLogItems").delete().eq("mealLogId", mealLogId);
      await sb.from("NutritionMealLogItems").insert(preparedItems);
    }

    const { data: updated, error: uErr } = await sb
      .from("NutritionMealLogs")
      .update({
        mealType: body.mealType || existing.mealType,
        mealDate: body.mealDate || existing.mealDate,
        note: body.note !== undefined ? body.note || null : existing.note,
        totalKcal: Number(totalKcal.toFixed(2)),
        totalProtein: Number(totalProtein.toFixed(2)),
        totalCarb: Number(totalCarb.toFixed(2)),
        totalFat: Number(totalFat.toFixed(2)),
      })
      .eq("mealLogId", mealLogId)
      .select("*")
      .single();

    if (uErr) return c.json({ message: uErr.message }, 500);
    return c.json({ message: "Đã cập nhật bữa ăn thành công", data: updated });
  } catch (err) {
    return c.json({ message: err instanceof Error ? err.message : "Lỗi cập nhật bữa ăn" }, 500);
  }
});

// 6. DELETE /api/nutrition/meal/:mealLogId
nutritionRoutes.delete("/meal/:mealLogId", async (c) => {
  const mealLogId = Number(c.req.param("mealLogId"));
  const sb = getSupabaseAdmin();
  const { error } = await sb.from("NutritionMealLogs").delete().eq("mealLogId", mealLogId);
  if (error) return c.json({ message: error.message }, 500);
  return c.json({ message: "Đã xóa bữa ăn thành công" });
});
