// Direct Google Gemini Vision REST client for Supabase Edge Functions
// Ported from App/AI_Nutrition_Service/gemini_food_analyzer.py

export interface IngredientCatalogItem {
  code: string;
  nameVi: string;
  nameEn?: string | null;
  category: string;
  servingSizeGrams: number;
}

export interface GeminiPrediction {
  code: string;
  name_vi: string;
  category: string;
  confidence: number;
  estimated_grams: number;
}

const SUPPORTED_GEMINI_MODELS = [
  "gemini-flash-lite-latest",
  "gemini-3.8-flash",
  "gemini-flash-latest",
  "gemini-2.5-flash",
];

function buildSystemPrompt(catalog: IngredientCatalogItem[]): string {
  const catalogSummary = catalog
    .map(
      (item) =>
        `- Code: "${item.code}" | Tên: "${item.nameVi}" | Danh mục: ${item.category} | Trọng lượng gợi ý: ${item.servingSizeGrams}g`,
    )
    .join("\n");

  return `Bạn là một Chuyên gia Dinh dưỡng Thể hình & Huấn luyện viên Gym (AI Sports Nutritionist) cao cấp của ứng dụng GymPlan.
Nhiệm vụ của bạn là phân tích ảnh chụp suất ăn của người tập gym, nhận diện chính xác các nguyên liệu có trên đĩa và ước lượng khối lượng (gram) thực tế của từng món.

DANH MỤC NGUYÊN LIỆU HỖ TRỢ TRONG CƠ SỞ DỮ LIỆU:
${catalogSummary}

QUY TẮC NHẬN DIỆN BẮT BUỘC:
1. KHÔNG PHẢI MÓN ĂN: Nếu ảnh chụp KHÔNG CHỨA món ăn, đồ uống hoặc suất ăn (ví dụ: bàn phím, màn hình, tường nhà, sàn nhà, khuôn mặt, đồ vật ngẫu nhiên), bạn BẮT BUỘC phải trả về:
   {"is_food": false, "total_detected": 0, "predictions": []}
2. NHẬN DIỆN CHUẨN XÁC:
   - Phân biệt rõ Bông cải xanh (broccoli) và Quả bơ (avocado): Súp lơ xanh có nụ hoa sần sùi sẫm màu; Quả bơ có thịt quả mịn màu vàng chanh/xanh nõn chuối.
   - Phân biệt rõ Thịt bò (beef_lean/beef_ground), Ức gà (chicken_breast) và Cá hồi (salmon): Không gán nhầm sốt thịt bò thành cá hồi hay cà rốt.
   - Phân biệt Cơm trắng (white_rice) với Đậu phụ (tofu_firm) hay Bún/Phở (rice_noodles).
3. MÃ NGUYÊN LIỆU (code): Bắt buộc phải khớp chính xác 100% với một trong các Code trong danh mục trên.
4. ƯỚC LƯỢNG KHỐI LƯỢNG (estimated_grams):
   - Đánh giá theo tỷ lệ bề mặt đĩa ăn và góc chụp (ví dụ: 1 phần ức gà trung bình 120g - 180g; 1 chén cơm trắng 150g - 200g; rau củ 50g - 120g).
5. ĐỊNH DẠNG ĐẦU RA: Bắt buộc trả về DUY NHẤT một chuỗi JSON hợp lệ (không kèm Markdown):
{
  "is_food": true,
  "dish_summary": "Mô tả ngắn gọn bữa ăn",
  "total_detected": 2,
  "predictions": [
    {
      "code": "chicken_breast",
      "name_vi": "Ức gà phi lê (luộc/áp chảo)",
      "category": "PROTEIN",
      "confidence": 0.95,
      "estimated_grams": 150.0
    }
  ]
}`;
}

export async function analyzeFoodWithGemini(
  imageBase64: string,
  mimeType: string,
  catalog: IngredientCatalogItem[],
): Promise<{ predictions: GeminiPrediction[]; modelUsed: string; dishSummary?: string }> {
  const apiKey = Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_API_KEY");
  if (!apiKey) {
    throw new Error("Thiếu GEMINI_API_KEY trong Supabase Edge Function Secrets.");
  }

  const systemPrompt = buildSystemPrompt(catalog);
  const payload = {
    contents: [
      {
        parts: [
          { text: systemPrompt },
          { inline_data: { mime_type: mimeType || "image/jpeg", data: imageBase64 } },
        ],
      },
    ],
    generationConfig: {
      response_mime_type: "application/json",
      temperature: 0.1,
    },
  };

  let lastError = "";
  for (const modelName of SUPPORTED_GEMINI_MODELS) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${apiKey}`;
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        lastError = `HTTP ${res.status} (${modelName})`;
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "{}";
      const parsed = JSON.parse(rawText.trim());

      if (parsed.is_food === false || parsed.total_detected === 0) {
        return { predictions: [], modelUsed: modelName, dishSummary: parsed.dish_summary };
      }

      const validCodes = new Set(catalog.map((c) => c.code));
      const clean: GeminiPrediction[] = (parsed.predictions || []).filter(
        (p: GeminiPrediction) => p && validCodes.has(p.code),
      );

      return {
        predictions: clean,
        modelUsed: modelName,
        dishSummary: parsed.dish_summary,
      };
    } catch (err) {
      lastError = `${modelName}: ${err instanceof Error ? err.message : String(err)}`;
    }
  }

  throw new Error(`Không thể gọi Gemini Vision API: ${lastError}`);
}
