import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "gymplan_admin_theme";
const THEME_EVENT_NAME = "gymplan-admin-theme-change";

export const normalizeTheme = (value) => (value === "light" ? "light" : "dark");

export const getStoredTheme = () => {
  try {
    return normalizeTheme(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "dark";
  }
};

export const applyTheme = (nextTheme) => {
  const normalized = normalizeTheme(nextTheme);
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", normalized);
    if (document.body) {
      document.body.setAttribute("data-theme", normalized);
    }
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage errors in restricted environments
  }
  return normalized;
};

export function useAdminTheme() {
  const [theme, setThemeState] = useState(getStoredTheme);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    const handleSync = (event) => {
      if (event.type === "storage" && event.key === THEME_STORAGE_KEY) {
        setThemeState(normalizeTheme(event.newValue));
      } else if (event.type === THEME_EVENT_NAME) {
        setThemeState(normalizeTheme(event.detail));
      }
    };

    window.addEventListener("storage", handleSync);
    window.addEventListener(THEME_EVENT_NAME, handleSync);
    return () => {
      window.removeEventListener("storage", handleSync);
      window.removeEventListener(THEME_EVENT_NAME, handleSync);
    };
  }, []);

  const setTheme = (nextTheme) => {
    const normalized = applyTheme(nextTheme);
    setThemeState(normalized);
    window.dispatchEvent(
      new CustomEvent(THEME_EVENT_NAME, { detail: normalized }),
    );
  };

  const toggleTheme = () => {
    setTheme(theme === "dark" ? "light" : "dark");
  };

  return { theme, setTheme, toggleTheme };
}
