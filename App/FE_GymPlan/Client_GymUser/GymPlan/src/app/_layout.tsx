import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from "expo-router";
import { restoreAuthSession, useAuthSession } from "@/auth-session";
import { useEffect, useState } from "react";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, Platform, useColorScheme, View } from "react-native";

import { AnimatedSplashOverlay } from "@/components/animated-icon";
import AppTabs from "@/components/app-tabs";

SplashScreen.preventAutoHideAsync();

export default function TabLayout() {
  const colorScheme = useColorScheme();
  const session = useAuthSession();
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void restoreAuthSession().finally(() => setReady(true));
    if (Platform.OS === "web" && typeof document !== "undefined") {
      const addHead = (tag: string, attrs: Record<string, string>) => {
        const key = attrs.rel || attrs.name;
        if (key && document.head.querySelector(`${tag}[rel="${key}"], ${tag}[name="${key}"]`)) return;
        const el = document.createElement(tag);
        Object.entries(attrs).forEach(([k, v]) => el.setAttribute(k, v));
        document.head.appendChild(el);
      };
      addHead("link", { rel: "manifest", href: "/manifest.json" });
      addHead("link", { rel: "apple-touch-icon", href: "/icon-192.png" });
      addHead("meta", { name: "theme-color", content: "#FF5A1F" });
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
    </ThemeProvider>
  );
}
