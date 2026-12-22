import { useEffect, useState } from "react";
import { Animated, Platform, StyleSheet, Text, View } from "react-native";

export type ToastType = "success" | "info" | "error";

interface ToastPayload {
  id: number;
  message: string;
  type: ToastType;
}

type Listener = (toast: ToastPayload | null) => void;

const listeners = new Set<Listener>();
let hideTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string, type: ToastType = "success", durationMs = 2600) {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  const payload: ToastPayload = { id: Date.now(), message, type };
  listeners.forEach((fn) => fn(payload));
  hideTimer = setTimeout(() => {
    listeners.forEach((fn) => fn(null));
    hideTimer = null;
  }, durationMs);
}

export function ToastHost() {
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const [opacity] = useState(() => new Animated.Value(0));

  useEffect(() => {
    const listener: Listener = (next) => {
      setToast(next);
      Animated.timing(opacity, {
        toValue: next ? 1 : 0,
        duration: 180,
        useNativeDriver: Platform.OS !== "web",
      }).start();
    };
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }, [opacity]);

  if (!toast) return null;

  const palette =
    toast.type === "error"
      ? { bg: "#2B1517", border: "#EF4444", dot: "#FF8A8A", text: "#FEE2E2" }
      : toast.type === "info"
        ? { bg: "#15232E", border: "#38BDF8", dot: "#38BDF8", text: "#E0F2FE" }
        : { bg: "#152414", border: "#8CFF2E", dot: "#8CFF2E", text: "#F0FDF4" };

  return (
    <View pointerEvents="none" style={styles.wrapper}>
      <Animated.View
        style={[
          styles.toast,
          {
            opacity,
            backgroundColor: palette.bg,
            borderColor: palette.border,
          },
        ]}
      >
        <View style={[styles.dot, { backgroundColor: palette.dot }]} />
        <Text style={[styles.text, { color: palette.text }]}>{toast.message}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: "absolute",
    top: Platform.OS === "ios" ? 56 : 24,
    left: 16,
    right: 16,
    zIndex: 9999,
    alignItems: "center",
  },
  toast: {
    maxWidth: 460,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  text: {
    flex: 1,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 18,
  },
});
