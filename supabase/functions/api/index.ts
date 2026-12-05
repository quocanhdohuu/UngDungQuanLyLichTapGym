import { Hono } from "hono";
import { cors } from "hono/cors";
import { authRoutes } from "./routes/auth.ts";
import { nutritionRoutes } from "./routes/nutrition.ts";
import { userRoutes } from "./routes/user.ts";
import { catalogRoutes } from "./routes/catalog.ts";

// Supabase Edge Functions expose routes under /api/... when function name is "api"
const app = new Hono().basePath("/api");

app.use(
  "*",
  cors({
    origin: "*",
    allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowHeaders: ["Content-Type", "Authorization", "apikey", "x-client-info"],
    credentials: true,
  }),
);

app.get("/health", (c) =>
  c.json({
    status: "healthy",
    service: "GymPlan Unified Supabase Edge API",
    geminiConfigured: Boolean(Deno.env.get("GEMINI_API_KEY") || Deno.env.get("GOOGLE_API_KEY")),
    timestamp: new Date().toISOString(),
  }),
);

app.route("/auth", authRoutes);
app.route("/api/nutrition", nutritionRoutes);
app.route("/api/user", userRoutes);
app.route("/", catalogRoutes);

app.notFound((c) => c.json({ message: `Không tìm thấy endpoint: ${c.req.path}` }, 404));
app.onError((err, c) => {
  console.error("[Edge API Error]", err);
  return c.json({ message: err.message || "Lỗi máy chủ nội bộ" }, 500);
});

Deno.serve(app.fetch);
