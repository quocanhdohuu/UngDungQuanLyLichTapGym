const fs = require("fs");
const path = require("path");
require(path.join(__dirname, "..", "App", "BE_GymPlan", "node_modules", "dotenv")).config({ path: path.join(__dirname, "..", "App", "BE_GymPlan", ".env") });
const db = require(path.join(__dirname, "..", "App", "BE_GymPlan", "src", "config", "db"));

const TABLES_IN_ORDER = [
  { name: "Accounts", idCol: "accountId", boolCols: [] },
  { name: "GymUsers", idCol: "profileId", boolCols: [] },
  { name: "LoginSessions", idCol: "loginSessionId", boolCols: [] },
  { name: "MuscleGroups", idCol: "groupId", boolCols: [] },
  { name: "Equipment", idCol: "equipmentId", boolCols: [] },
  { name: "Exercises", idCol: "exerciseId", boolCols: [] },
  { name: "ExerciseMedia", idCol: "mediaId", boolCols: [] },
  { name: "ExerciseMuscleGroups", idCol: "exerciseMuscleGroupId", boolCols: [] },
  { name: "ExerciseEquipment", idCol: null, boolCols: [] },
  { name: "ExerciseAlternatives", idCol: "alternativeId", boolCols: [] },
  { name: "WorkoutPlans", idCol: "planId", boolCols: ["isTemplate"] },
  { name: "WorkoutDays", idCol: "dayId", boolCols: [] },
  { name: "ExerciseConfigs", idCol: "configId", boolCols: [] },
  { name: "GymUserWorkoutPlans", idCol: null, boolCols: [] },
  { name: "WorkoutSessions", idCol: "workoutSessionId", boolCols: [] },
  { name: "PerformedExercises", idCol: "performedExerciseId", boolCols: ["isSubstituted", "isActive", "isCompleted"] },
  { name: "ExerciseSets", idCol: "setId", boolCols: [] },
  { name: "BodyMetrics", idCol: "metricId", boolCols: [] },
  { name: "NutritionIngredients", idCol: "ingredientId", boolCols: ["isAiSupported"] },
  { name: "NutritionMealLogs", idCol: "mealLogId", boolCols: [] },
  { name: "NutritionMealLogItems", idCol: "itemId", boolCols: [] },
];

function escapePgValue(val, isBool) {
  if (val === null || val === undefined) return "NULL";
  if (isBool) return val ? "TRUE" : "FALSE";
  if (val instanceof Date) {
    if (isNaN(val.getTime())) return "NULL";
    return `'${val.toISOString()}'`;
  }
  if (typeof val === "number") return Number.isFinite(val) ? String(val) : "NULL";
  if (typeof val === "boolean") return val ? "TRUE" : "FALSE";
  const str = String(val).replace(/'/g, "''");
  return `'${str}'`;
}

(async () => {
  const outPath = path.join(__dirname, "..", "supabase", "migrations", "202612050004_restore_legacy_data.sql");
  const lines = [
    "-- =============================================================================",
    "-- AUTO-GENERATED MIGRATION: RESTORE ALL LEGACY DATA FROM LOCAL MYSQL",
    `-- Generated at: ${new Date().toISOString()}`,
    "-- =============================================================================",
    "",
    "-- Clear seeded default rows that might conflict with original IDs",
    'TRUNCATE TABLE "NutritionMealLogItems", "NutritionMealLogs", "BodyMetrics", "ExerciseSets", "PerformedExercises", "WorkoutSessions", "GymUserWorkoutPlans", "ExerciseConfigs", "WorkoutDays", "WorkoutPlans", "ExerciseAlternatives", "ExerciseEquipment", "ExerciseMuscleGroups", "ExerciseMedia", "Exercises", "Equipment", "MuscleGroups", "LoginSessions", "GymUsers", "Accounts", "NutritionIngredients" RESTART IDENTITY CASCADE;',
    "",
  ];

  let totalRows = 0;

  for (const tbl of TABLES_IN_ORDER) {
    const [rows] = await db.promise().query(`SELECT * FROM \`${tbl.name}\``);
    if (!rows || rows.length === 0) {
      lines.push(`-- ${tbl.name}: 0 rows`);
      continue;
    }

    const cols = Object.keys(rows[0]);
    const colList = cols.map((c) => `"${c}"`).join(", ");
    lines.push(`-- ${tbl.name}: ${rows.length} rows`);

    const BATCH_SIZE = 200;
    for (let i = 0; i < rows.length; i += BATCH_SIZE) {
      const batch = rows.slice(i, i + BATCH_SIZE);
      const valuesSql = batch
        .map((row) => {
          const vals = cols.map((c) => escapePgValue(row[c], tbl.boolCols.includes(c)));
          return `(${vals.join(", ")})`;
        })
        .join(",\n");

      const overrideClause = tbl.idCol ? " OVERRIDING SYSTEM VALUE" : "";
      lines.push(`INSERT INTO "${tbl.name}" (${colList})${overrideClause} VALUES\n${valuesSql}\nON CONFLICT DO NOTHING;`);
    }

    if (tbl.idCol) {
      lines.push(
        `SELECT setval(pg_get_serial_sequence('"${tbl.name}"', '${tbl.idCol}'), COALESCE((SELECT MAX("${tbl.idCol}") FROM "${tbl.name}"), 1), true);`,
      );
    }
    lines.push("");
    totalRows += rows.length;
    console.log(`Exported ${tbl.name}: ${rows.length} rows`);
  }

  fs.writeFileSync(outPath, lines.join("\n"), "utf8");
  console.log(`\nSUCCESS! Exported ${totalRows} total rows to ${outPath}`);
  process.exit(0);
})().catch((err) => {
  console.error("Export failed:", err);
  process.exit(1);
});
