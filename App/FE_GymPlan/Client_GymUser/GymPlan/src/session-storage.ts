import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const key = "gymplan.session.v1";

export const readSession = async (): Promise<string | null> => {
  if (Platform.OS === "web") {
    try {
      return typeof window !== "undefined" ? window.localStorage.getItem(key) : null;
    } catch {
      return null;
    }
  }
  return SecureStore.getItemAsync(key);
};

export const writeSession = async (value: string | null): Promise<void> => {
  if (Platform.OS === "web") {
    try {
      if (typeof window === "undefined") return;
      if (value == null) window.localStorage.removeItem(key);
      else window.localStorage.setItem(key, value);
    } catch {
      // Ignore storage quota / private mode errors
    }
    return;
  }
  if (value == null) {
    await SecureStore.deleteItemAsync(key);
  } else {
    await SecureStore.setItemAsync(key, value);
  }
};
