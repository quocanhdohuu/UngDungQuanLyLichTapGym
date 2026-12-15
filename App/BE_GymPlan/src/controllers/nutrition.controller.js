const NutritionModel = require("../models/nutrition.model");
const aiNutritionService = require("../services/aiNutritionService");
const cloudinaryService = require("../services/cloudinaryService");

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

function validateIngredientPayload(body = {}) {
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
    return {
      error: "Mã code chỉ gồm chữ cái, số, dấu gạch dưới (_) hoặc gạch ngang (-), tối đa 50 ký tự.",
    };
  }
  if (!nameVi) return { error: "Tên tiếng Việt không được để trống." };
  if (!ALLOWED_CATEGORIES.has(category)) {
    return { error: "Nhóm dinh dưỡng không hợp lệ." };
  }

  for (const [label, val] of [
    ["Kcal/gram", kcalPerGram],
    ["Protein/gram", proteinPerGram],
    ["Carb/gram", carbPerGram],
    ["Fat/gram", fatPerGram],
  ]) {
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

const nutritionController = {
  /**
   * API 1: Phân tích ảnh món ăn từ camera/thư viện ảnh
   * POST /api/nutrition/analyze-image
   */
  analyzeImage: async (req, res) => {
    try {
      let fileBuffer = null;
      let mimetype = "image/jpeg";
      let originalname = "dish.jpg";

      if (req.file) {
        fileBuffer = req.file.buffer;
        mimetype = req.file.mimetype || "image/jpeg";
        originalname = req.file.originalname || "dish.jpg";
      } else if (req.body?.imageBase64 || req.body?.image) {
        const rawBase64 = req.body.imageBase64 || req.body.image;
        const matches = rawBase64.match(/^data:([A-Za-z-+\/]+);base64,(.+)$/);
        if (matches && matches.length === 3) {
          mimetype = matches[1];
          fileBuffer = Buffer.from(matches[2], "base64");
        } else {
          fileBuffer = Buffer.from(rawBase64, "base64");
          mimetype = req.body.mimeType || "image/jpeg";
        }
      }

      if (!fileBuffer || fileBuffer.length === 0) {
        return res.status(400).json({ message: "Vui lòng đính kèm file ảnh suất ăn (field: image hoặc imageBase64)." });
      }

      // 1. Gửi ảnh sang AI Microservice để phân tích
      const aiResult = await aiNutritionService.predictMealFromImage(
        fileBuffer,
        originalname,
        mimetype
      );

      const predictions = aiResult.predictions || [];
      const codes = predictions.map(p => p.code);

      // 2. Tra cứu hệ số dinh dưỡng trong CSDL MySQL
      const dbIngredients = await NutritionModel.getIngredientsByCodes(codes);
      const dbMap = new Map(dbIngredients.map(item => [item.code, item]));

      let totalEstKcal = 0;
      let totalEstProtein = 0;
      let totalEstCarb = 0;
      let totalEstFat = 0;

      // 3. Quy đổi khối lượng gram sang Calo và Macros chi tiết
      const enrichedPredictions = predictions.map(p => {
        const ing = dbMap.get(p.code);
        const estGrams = Number(p.estimated_grams) || (ing ? Number(ing.servingSizeGrams) : 100);

        let kcalPerG = ing ? Number(ing.kcalPerGram) : 1.5;
        let pPerG = ing ? Number(ing.proteinPerGram) : 0.1;
        let cPerG = ing ? Number(ing.carbPerGram) : 0.2;
        let fPerG = ing ? Number(ing.fatPerGram) : 0.05;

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
          nameEn: ing ? ing.nameEn : p.name_en,
          category: ing ? ing.category : p.category,
          confidence: Number((p.confidence || 0.85).toFixed(3)),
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

      return res.status(200).json({
        status: "success",
        inferenceTimeMs: aiResult.inference_time_ms || 0,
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
      console.error("[nutritionController.analyzeImage] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi phân tích hình ảnh món ăn: " + err.message });
    }
  },

  /**
   * API 2: Chốt và Lưu Bữa Ăn (sau khi user đã kiểm tra và điều chỉnh gram)
   * POST /api/nutrition/log-meal
   */
  logMeal: async (req, res) => {
    try {
      const profileId = req.userSession?.profileId || req.body.profileId;
      if (!profileId) {
        return res.status(400).json({ message: "Thiếu thông tin profileId người dùng." });
      }

      let items = req.body.items;
      if (typeof items === "string") {
        try {
          items = JSON.parse(items);
        } catch {
          return res.status(400).json({ message: "Định dạng danh sách nguyên liệu (items) không hợp lệ." });
        }
      }

      if (!Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ message: "Bữa ăn phải có ít nhất 1 nguyên liệu." });
      }

      let imageUrl = req.body.imageUrl || null;

      // Nếu có gửi kèm file ảnh trực tiếp thì upload lên Cloudinary
      if (req.file) {
        try {
          const uploadResult = await cloudinaryService.uploadMedia(req.file.buffer, req.file.mimetype);
          imageUrl = uploadResult.secure_url;
        } catch (uploadErr) {
          console.warn("[nutritionController.logMeal] Upload Cloudinary thất bại, tiếp tục lưu không ảnh:", uploadErr.message);
        }
      }

      const mealData = {
        profileId: Number(profileId),
        mealType: req.body.mealType || "LUNCH",
        mealDate: req.body.mealDate || new Date().toISOString().slice(0, 10),
        imageUrl,
        note: req.body.note || null,
        items,
      };

      const savedMeal = await NutritionModel.createMealLog(mealData);

      return res.status(201).json({
        status: "success",
        message: "Lưu bữa ăn thành công!",
        data: savedMeal,
      });
    } catch (err) {
      console.error("[nutritionController.logMeal] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi lưu nhật ký bữa ăn: " + err.message });
    }
  },

  /**
   * API 3: Lấy tổng hợp dinh dưỡng và danh sách bữa ăn theo ngày
   * GET /api/nutrition/daily-summary?date=YYYY-MM-DD&profileId=...
   */
  getDailySummary: async (req, res) => {
    try {
      const profileId = req.userSession?.profileId || req.query.profileId;
      if (!profileId) {
        return res.status(400).json({ message: "Thiếu thông tin profileId người dùng." });
      }

      const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
      const summaryData = await NutritionModel.getDailySummary(Number(profileId), dateStr);

      return res.status(200).json({
        status: "success",
        data: summaryData,
      });
    } catch (err) {
      console.error("[nutritionController.getDailySummary] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi lấy dữ liệu dinh dưỡng: " + err.message });
    }
  },

  /**
   * API 4: Tìm kiếm danh mục nguyên liệu (phục vụ chọn thêm món thủ công)
   * GET /api/nutrition/ingredients?q=...&category=...
   */
  searchIngredients: async (req, res) => {
    try {
      const keyword = req.query.q || req.query.search || "";
      const category = req.query.category || null;
      const aiParam = req.query.isAiSupported;
      const aiSupported =
        aiParam === "true" || aiParam === "1"
          ? true
          : aiParam === "false" || aiParam === "0"
            ? false
            : null;

      const ingredients = await NutritionModel.searchIngredients(
        keyword,
        category,
        aiSupported
      );

      return res.status(200).json({
        status: "success",
        total: ingredients.length,
        data: ingredients,
      });
    } catch (err) {
      console.error("[nutritionController.searchIngredients] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi tra cứu danh mục nguyên liệu: " + err.message });
    }
  },

  getIngredientById: async (req, res) => {
    try {
      const ingredientId = Number(req.params.ingredientId);
      const ingredient = await NutritionModel.getIngredientById(ingredientId);
      if (!ingredient) {
        return res.status(404).json({ message: "Không tìm thấy thành phần dinh dưỡng." });
      }
      return res.status(200).json({ status: "success", data: ingredient });
    } catch (err) {
      return res.status(500).json({ message: "Lỗi lấy chi tiết thành phần dinh dưỡng: " + err.message });
    }
  },

  createIngredient: async (req, res) => {
    try {
      const { error, data } = validateIngredientPayload(req.body);
      if (error) return res.status(400).json({ message: error });

      const created = await NutritionModel.createIngredient(data);
      return res.status(201).json({
        status: "success",
        message: "Thêm thành phần dinh dưỡng thành công.",
        data: created,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "Mã code thành phần dinh dưỡng đã tồn tại." });
      }
      console.error("[nutritionController.createIngredient] Lỗi:", err);
      return res.status(500).json({ message: "Thêm thành phần dinh dưỡng thất bại: " + err.message });
    }
  },

  updateIngredient: async (req, res) => {
    try {
      const ingredientId = Number(req.params.ingredientId);
      const { error, data } = validateIngredientPayload(req.body);
      if (error) return res.status(400).json({ message: error });

      const updated = await NutritionModel.updateIngredient(ingredientId, data);
      if (!updated) {
        return res.status(404).json({ message: "Không tìm thấy thành phần dinh dưỡng để cập nhật." });
      }
      return res.status(200).json({
        status: "success",
        message: "Cập nhật thành phần dinh dưỡng thành công.",
        data: updated,
      });
    } catch (err) {
      if (err.code === "ER_DUP_ENTRY") {
        return res.status(409).json({ message: "Mã code thành phần dinh dưỡng đã tồn tại." });
      }
      console.error("[nutritionController.updateIngredient] Lỗi:", err);
      return res.status(500).json({ message: "Cập nhật thành phần dinh dưỡng thất bại: " + err.message });
    }
  },

  deleteIngredient: async (req, res) => {
    try {
      const ingredientId = Number(req.params.ingredientId);
      const deleted = await NutritionModel.deleteIngredient(ingredientId);
      if (!deleted) {
        return res.status(404).json({ message: "Không tìm thấy thành phần dinh dưỡng để xóa." });
      }
      return res.status(200).json({
        status: "success",
        message: "Xóa thành phần dinh dưỡng thành công.",
      });
    } catch (err) {
      if (err.code === "ER_ROW_IS_REFERENCED_2" || err.errno === 1451) {
        return res.status(409).json({
          message: "Không thể xóa thành phần dinh dưỡng đang được sử dụng trong nhật ký bữa ăn.",
        });
      }
      console.error("[nutritionController.deleteIngredient] Lỗi:", err);
      return res.status(500).json({ message: "Xóa thành phần dinh dưỡng thất bại: " + err.message });
    }
  },

  /**
   * API 5: Lấy chi tiết 1 bữa ăn
   * GET /api/nutrition/meal/:mealLogId
   */
  getMealDetail: async (req, res) => {
    try {
      const profileId = req.userSession?.profileId || req.query.profileId;
      const mealLogId = req.params.mealLogId;

      const meal = await NutritionModel.getMealDetail(Number(mealLogId), Number(profileId));
      if (!meal) {
        return res.status(404).json({ message: "Không tìm thấy bữa ăn hoặc bạn không có quyền xem." });
      }

      return res.status(200).json({
        status: "success",
        data: meal,
      });
    } catch (err) {
      console.error("[nutritionController.getMealDetail] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi lấy chi tiết bữa ăn: " + err.message });
    }
  },

  /**
   * API 6: Xóa bữa ăn
   * DELETE /api/nutrition/meal/:mealLogId
   */
  deleteMeal: async (req, res) => {
    try {
      const profileId = req.userSession?.profileId || req.body.profileId || req.query.profileId;
      const mealLogId = req.params.mealLogId;

      const deleted = await NutritionModel.deleteMealLog(Number(mealLogId), Number(profileId));
      if (!deleted) {
        return res.status(404).json({ message: "Không tìm thấy bữa ăn để xóa." });
      }

      return res.status(200).json({
        status: "success",
        message: "Đã xóa bữa ăn thành công.",
      });
    } catch (err) {
      console.error("[nutritionController.deleteMeal] Lỗi:", err);
      return res.status(500).json({ message: "Lỗi xóa bữa ăn: " + err.message });
    }
  },
};

module.exports = nutritionController;
