import React from "react";
import { router } from "expo-router";
import { NutritionLogView } from "@/components/nutrition/nutrition-log-view";

export default function NutritionHistoryScreen() {
  return (
    <NutritionLogView
      onBack={() => (router.canGoBack() ? router.back() : router.replace("/nutrition" as any))}
    />
  );
}
