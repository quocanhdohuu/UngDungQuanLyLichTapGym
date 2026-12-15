import { NutritionGoalKey } from "@/utils/nutrition-targets";

export interface NutritionGuideArticle {
  id: string;
  tag: string;
  title: string;
  summary: string;
  points: string[];
}

export interface MealPlanSuggestion {
  id: string;
  goal: NutritionGoalKey;
  title: string;
  kcalRange: string;
  macroSplit: string;
  description: string;
  meals: {
    slot: string;
    example: string;
    focus: string;
  }[];
}

export type NoteCategory =
  | "WARMUP"
  | "TECHNIQUE"
  | "RECOVERY"
  | "HYDRATION"
  | "INJURY";

export interface TrainingNoteItem {
  id: string;
  category: NoteCategory;
  categoryLabel: string;
  icon: string;
  priority: "ESSENTIAL" | "WARNING" | "TIP";
  title: string;
  summary: string;
  bullets: string[];
}

export const NUTRITION_PRINCIPLES: NutritionGuideArticle[] = [
  {
    id: "pre-workout",
    tag: "TRƯỚC BUỔI TẬP",
    title: "Nạp năng lượng trước tập 60–90 phút",
    summary:
      "Ưu tiên tinh bột hấp thu vừa/chậm kết hợp lượng đạm nhẹ để duy trì sức bền suốt buổi tập.",
    points: [
      "Chọn 30–50g tinh bột dễ tiêu (yến mạch, khoai lang, chuối, bánh mì nguyên cám).",
      "Bổ sung 20–30g đạm nạc (trứng, ức gà, sữa chua Hy Lạp hoặc whey).",
      "Hạn chế chất béo quá cao sát giờ tập vì làm chậm tiêu hóa và dễ đầy bụng.",
    ],
  },
  {
    id: "post-workout",
    tag: "SAU BUỔI TẬP",
    title: "Phục hồi cơ bắp sau tập luyện",
    summary:
      "Bổ sung Protein và Carb trong vòng 1–2 giờ sau buổi tập giúp tái tổng hợp glycogen và sửa chữa sợi cơ.",
    points: [
      "Mục tiêu 25–40g Protein chất lượng cao (ức gà, cá hồi, thịt bò nạc, trứng, whey).",
      "Kết hợp Carb theo mục tiêu: tăng cơ nên nạp 40–70g carb; giảm mỡ nạp mức vừa phải.",
      "Đừng bỏ qua rau xanh và khoáng chất để hỗ trợ tiêu hóa và giảm viêm.",
    ],
  },
  {
    id: "protein-rule",
    tag: "NGUYÊN TẮC MACRO",
    title: "Phân bổ đạm đều trong ngày",
    summary:
      "Cơ thể hấp thụ và kích thích tổng hợp protein cơ bắp hiệu quả hơn khi chia đều thành 3–5 bữa.",
    points: [
      "Mức khuyến nghị cho người tập gym: 1.6g – 2.2g Protein trên mỗi kg cân nặng.",
      "Chất béo tốt (dầu ô liu, quả bơ, các loại hạt, cá béo) nên chiếm 20–30% tổng calo để ổn định hormone.",
      "Duy trì thâm hụt hoặc thặng dư calo ổn định 300–400 kcal/ngày thay vì cắt giảm cực đoan.",
    ],
  },
];

export const MEAL_PLAN_SUGGESTIONS: MealPlanSuggestion[] = [
  {
    id: "bulk-clean",
    goal: "MUSCLE_GAIN",
    title: "Thực đơn Tăng cơ sạch (Clean Bulk)",
    kcalRange: "2.400 – 2.700 kcal",
    macroSplit: "P 30% • C 45% • F 25%",
    description:
      "Thặng dư nhẹ ~300 kcal giúp phát triển khối cơ nạc và tối ưu hiệu suất nâng tạ mà hạn chế tích mỡ.",
    meals: [
      {
        slot: "Bữa sáng",
        example: "3 quả trứng + 2 lát bánh mì nguyên cám + 1 quả chuối",
        focus: "Đạm nhanh & tinh bột khởi đầu ngày",
      },
      {
        slot: "Bữa trưa",
        example: "180g ức gà áp chảo + 200g cơm trắng/gạo lứt + rau luộc",
        focus: "Nạp năng lượng chính",
      },
      {
        slot: "Trước tập (60 phút)",
        example: "1 củ khoai lang vừa + 1 hũ sữa chua Hy Lạp",
        focus: "Giữ sức bền buổi tập",
      },
      {
        slot: "Sau tập / Bữa tối",
        example: "180g thịt bò nạc hoặc cá hồi + 150g cơm + salad dầu ô liu",
        focus: "Phục hồi cơ & bổ sung chất béo tốt",
      },
    ],
  },
  {
    id: "cut-fat",
    goal: "FAT_LOSS",
    title: "Thực đơn Giảm mỡ giữ cơ (Cutting)",
    kcalRange: "1.650 – 1.950 kcal",
    macroSplit: "P 35% • C 40% • F 25%",
    description:
      "Giữ đạm cao (2g/kg) kết hợp nhiều rau xanh giúp no lâu và bảo toàn khối cơ khi thâm hụt calo.",
    meals: [
      {
        slot: "Bữa sáng",
        example: "2 quả trứng luộc + 40g yến mạch + ít quả mọng",
        focus: "No lâu, kiểm soát đường huyết",
      },
      {
        slot: "Bữa trưa",
        example: "160g ức gà luộc/nướng + 120g gạo lứt + 200g bông cải xanh",
        focus: "Giàu xơ, ít calo rỗng",
      },
      {
        slot: "Bữa phụ / Trước tập",
        example: "1 quả táo hoặc 1 quả chuối nhỏ + 1 ly cà phê đen",
        focus: "Tăng tỉnh táo khi tập",
      },
      {
        slot: "Bữa tối",
        example: "160g cá basa/phi lê cá trắng + 100g khoai lang + rau trộn",
        focus: "Nhẹ bụng, dễ ngủ, đủ đạm",
      },
    ],
  },
  {
    id: "maintain-fit",
    goal: "MAINTAIN",
    title: "Thực đơn Cân bằng & Duy trì thể lực",
    kcalRange: "2.000 – 2.250 kcal",
    macroSplit: "P 28% • C 47% • F 25%",
    description:
      "Phù hợp duy trì cân nặng, cải thiện sức khỏe tim mạch và sức bền tập luyện ổn định.",
    meals: [
      {
        slot: "Bữa sáng",
        example: "Bánh mì nguyên cám + trứng ốp la + 1 ly sữa ít đường",
        focus: "Đủ nhóm chất cơ bản",
      },
      {
        slot: "Bữa trưa",
        example: "150g thịt nạc/tôm/cá + 150g cơm + canh rau",
        focus: "Bữa ăn gia đình cân đối",
      },
      {
        slot: "Bữa phụ",
        example: "1 nắm hạnh nhân (20g) + 1 hộp sữa chua không đường",
        focus: "Chất béo tốt & lợi khuẩn",
      },
      {
        slot: "Bữa tối",
        example: "150g thịt/cá + rau củ hấp + 100g cơm hoặc khoai",
        focus: "Phục hồi nhẹ nhàng",
      },
    ],
  },
];

export const NOTE_CATEGORIES: { id: "ALL" | NoteCategory; label: string }[] = [
  { id: "ALL", label: "Tất cả" },
  { id: "WARMUP", label: "Khởi động" },
  { id: "TECHNIQUE", label: "Kỹ thuật" },
  { id: "RECOVERY", label: "Phục hồi" },
  { id: "HYDRATION", label: "Nước & Khoáng" },
  { id: "INJURY", label: "Phòng chấn thương" },
];

export const TRAINING_NOTES: TrainingNoteItem[] = [
  {
    id: "warmup-protocol",
    category: "WARMUP",
    categoryLabel: "Khởi động",
    icon: "🔥",
    priority: "ESSENTIAL",
    title: "Quy trình khởi động 5–10 phút trước khi vào bài chính",
    summary:
      "Không bao giờ vào thẳng mức tạ nặng khi cơ và khớp còn lạnh.",
    bullets: [
      "3–5 phút cardio nhẹ (đi bộ dốc, đạp xe) để tăng nhịp tim và nhiệt độ cơ thể.",
      "Xoay linh hoạt các khớp sắp tập: vai, cổ tay, hông, gối, cổ chân (Dynamic Stretching).",
      "Thực hiện 1–2 hiệp khởi động (Warm-up sets) với tạ nhẹ 40–60% mức tạ chính.",
    ],
  },
  {
    id: "breathing-bracing",
    category: "TECHNIQUE",
    categoryLabel: "Kỹ thuật",
    icon: "🫁",
    priority: "ESSENTIAL",
    title: "Kỹ thuật hít thở & gồng Core (Bracing) đúng cách",
    summary:
      "Thở đúng giúp ổn định cột sống, tăng lực phát ra và tránh chóng mặt khi nâng tạ.",
    bullets: [
      "Nguyên tắc cơ bản: Hít vào khi hạ tạ (Eccentric), thở ra khi đẩy/kéo nặng (Concentric).",
      "Với các bài nặng (Squat, Deadlift): hít sâu vào bụng (không rụt vai), gồng chặt cơ bụng 360° trước khi xuống tạ.",
      "Tránh nín thở quá lâu liên tục gây tăng huyết áp đột ngột.",
    ],
  },
  {
    id: "form-over-ego",
    category: "INJURY",
    categoryLabel: "Phòng chấn thương",
    icon: "⚠️",
    priority: "WARNING",
    title: "Ưu tiên biên độ chuẩn (Form) thay vì chạy theo mức tạ",
    summary:
      "Ego lifting (tăng tạ vượt khả năng kiểm soát) là nguyên nhân hàng đầu gây chấn thương lưng dưới và khớp vai.",
    bullets: [
      "Kiểm soát pha hạ tạ chậm 2–3 giây thay vì thả rơi tự do.",
      "Nếu phải giật lưng hoặc vặn người mới lên được tạ, hãy giảm 10–15% khối lượng.",
      "Dừng tập ngay nếu cảm thấy đau nhói ở khớp, gân hoặc cột sống (khác với cảm giác mỏi/căng cơ thông thường).",
    ],
  },
  {
    id: "sleep-recovery",
    category: "RECOVERY",
    categoryLabel: "Phục hồi",
    icon: "🌙",
    priority: "TIP",
    title: "Cơ bắp phát triển khi nghỉ ngơi, không phải lúc đang tập",
    summary:
      "Tập liên tục không nghỉ khiến cortisol tăng cao, giảm sức mạnh và dễ chững tạ.",
    bullets: [
      "Ngủ đủ 7–9 tiếng mỗi đêm để tối ưu hormone tăng trưởng và phục hồi hệ thần kinh.",
      "Mỗi nhóm cơ lớn (Ngực, Lưng, Chân) cần tối thiểu 48 giờ nghỉ trước khi tập nặng lại.",
      "Sau 6–8 tuần tập cường độ cao, nên có 1 tuần giảm tải (Deload) với mức tạ/số hiệp nhẹ hơn ~30%.",
    ],
  },
  {
    id: "hydration-electrolytes",
    category: "HYDRATION",
    categoryLabel: "Nước & Khoáng",
    icon: "💧",
    priority: "TIP",
    title: "Bù nước & điện giải trong suốt buổi tập",
    summary:
      "Mất nước chỉ 2% trọng lượng cơ thể cũng làm giảm rõ rệt sức bền và sự tập trung.",
    bullets: [
      "Uống khoảng 400–500ml nước trước buổi tập 1–2 giờ.",
      "Nhấp từng ngụm nhỏ 150–200ml mỗi 15–20 phút trong lúc tập (tránh uống ực quá nhiều gây xóc bụng).",
      "Nếu tập nặng kéo dài >75 phút hoặc ra nhiều mồ hôi, cân nhắc bổ sung thêm muối khoáng/điện giải.",
    ],
  },
];
