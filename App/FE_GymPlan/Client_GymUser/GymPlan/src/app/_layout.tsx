import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { restoreAuthSession, useAuthSession } from "@/auth-session";
import { useEffect, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, Platform, useColorScheme, View } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";
import { ToastHost } from "@/components/common/toast";

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const session = useAuthSession();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void restoreAuthSession().finally(() => setReady(true));
    if (Platform.OS === "web" && typeof document !== "undefined") {
      // Khóa thu phóng (pinch-zoom & auto-zoom trên iOS Safari PWA)
      let vp = document.head.querySelector('meta[name="viewport"]');
      if (!vp) {
        vp = document.createElement("meta");
        vp.setAttribute("name", "viewport");
        document.head.appendChild(vp);
      }
      vp.setAttribute(
        "content",
        "width=device-width, initial-scale=1, maximum-scale=1, minimum-scale=1, user-scalable=no, viewport-fit=cover",
      );

      if (!document.head.querySelector("#pwa-no-zoom")) {
        const style = document.createElement("style");
        style.id = "pwa-no-zoom";
        style.textContent = `
          html, body {
            touch-action: manipulation;
            overscroll-behavior: none;
            -webkit-text-size-adjust: 100%;
          }
          input, textarea, select {
            font-size: 16px !important;
          }
        `;
        document.head.appendChild(style);
      }

      document.addEventListener("gesturestart", (e) => e.preventDefault(), { passive: false });

      const addHead = (tag: string, attrs: Record<string, string>) => {
        const key = attrs.rel || attrs.name;
        if (key && document.head.querySelector(`${tag}[rel="${key}"], ${tag}[name="${key}"]`)) return;
        const el = document.createElement(tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        document.head.appendChild(el);
      };
      addHead("link", { rel: "manifest", href: "/manifest.json?v=2" });
      addHead("link", { rel: "apple-touch-icon", href: "/icon-192.png?v=2" });
      addHead("meta", { name: "theme-color", content: "#0D1112" });
      addHead("meta", { name: "apple-mobile-web-app-capable", content: "yes" });
      addHead("meta", { name: "apple-mobile-web-app-status-bar-style", content: "black-translucent" });
      addHead("meta", { name: "apple-mobile-web-app-title", content: "GymPlan" });
      if ("serviceWorker" in navigator) {
        navigator.serviceWorker.register("/sw.js").catch(() => {});
      }
    }
  }, []);
  if (!ready) return <View style={{ flex: 1, backgroundColor: "#0D1112", justifyContent: "center" }}><ActivityIndicator color="#8CFF2E" /></View>;
  return (
    <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
      <AnimatedSplashOverlay />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: "fade",
          animationDuration: 250,
        }}
      >
        <Stack.Protected guard={!session}>
          <Stack.Screen name="index" />
          <Stack.Screen name="auth/forgot-password" />
        </Stack.Protected>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="home/index" />
          <Stack.Screen name="nutrition/index" />
          <Stack.Screen name="nutrition/history" />
          <Stack.Screen name="nutrition/camera" />
          <Stack.Screen name="nutrition/review" />
          <Stack.Screen name="library/index" />
          <Stack.Screen name="library/nutrition-guide" />
          <Stack.Screen name="library/ingredients" />
          <Stack.Screen name="library/notes" />
          <Stack.Screen name="plans/index" />
          <Stack.Screen name="plans/create" />
          <Stack.Screen name="plans/[id]" />
          <Stack.Screen name="exercises/index" />
          <Stack.Screen name="exercises/[id]" />
          <Stack.Screen name="templates/index" />
          <Stack.Screen name="templates/[id]" />
          <Stack.Screen name="workout/index" />
          <Stack.Screen name="history/index" />
          <Stack.Screen name="history/[id]" />
          <Stack.Screen name="progress/index" />
          <Stack.Screen name="profile/index" />
        </Stack.Protected>
      </Stack>
      <AppTabs />
      <ToastHost />
    </ThemeProvider>
  );
}
