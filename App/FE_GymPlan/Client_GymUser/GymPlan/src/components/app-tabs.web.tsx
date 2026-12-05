import { Href, router, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ACTIVE_COLOR = "#8CFF2E";
const INACTIVE_COLOR = "#A7ADB0";
const NAV_BACKGROUND = "#101416";

type TabKey = "home" | "plans" | "exercises" | "progress" | "profile";

const tabs: { label: string; route: string; key: TabKey }[] = [
  { label: "Trang chủ", route: "/home", key: "home" },
  { label: "Lịch tập", route: "/plans", key: "plans" },
  { label: "Thư viện", route: "/exercises", key: "exercises" },
  { label: "Tiến độ", route: "/progress", key: "progress" },
  { label: "Cá nhân", route: "/profile", key: "profile" },
];

function TabIcon({ name, color }: { name: TabKey; color: string }) {
  const common = {
    width: 21,
    height: 21,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: color,
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
  };

  switch (name) {
    case "home":
      return (
        <svg {...common}>
          <path d="M3 10.5L12 3l9 7.5" />
          <path d="M5 9.5V20a1 1 0 0 0 1 1h4.5v-6h3v6H18a1 1 0 0 0 1-1V9.5" />
        </svg>
      );
    case "plans":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <line x1="16" y1="2" x2="16" y2="6" />
          <line x1="8" y1="2" x2="8" y2="6" />
          <line x1="3" y1="10" x2="21" y2="10" />
        </svg>
      );
    case "exercises":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
        </svg>
      );
    case "progress":
      return (
        <svg {...common}>
          <polyline points="22 7 13.5 15.5 8.5 10.5 2 17" />
          <polyline points="16 7 22 7 22 13" />
        </svg>
      );
    case "profile":
      return (
        <svg {...common}>
          <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
          <circle cx="12" cy="7" r="4" />
        </svg>
      );
  }
}

export default function AppTabs() {
  const pathname = usePathname();

  if (!tabs.some((tab) => pathname === tab.route)) {
    return null;
  }

  return (
    <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
      <View style={styles.container}>
        {tabs.map((tab) => {
          const isActive = pathname === tab.route;
          const color = isActive ? ACTIVE_COLOR : INACTIVE_COLOR;

          return (
            <Pressable
              key={tab.route}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => router.replace(tab.route as Href)}
              style={styles.tab}
            >
              <View style={styles.icon}>
                <TabIcon name={tab.key} color={color} />
              </View>
              <Text
                style={[
                  styles.label,
                  { color },
                  isActive && styles.activeLabel,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    backgroundColor: NAV_BACKGROUND,
  },
  container: {
    height: 62,
    flexDirection: "row",
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#303638",
    backgroundColor: NAV_BACKGROUND,
  },
  tab: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  icon: {
    width: 21,
    height: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 10,
    lineHeight: 13,
    fontWeight: "500",
  },
  activeLabel: {
    fontWeight: "700",
  },
});
