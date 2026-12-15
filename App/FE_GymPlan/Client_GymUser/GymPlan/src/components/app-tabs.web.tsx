import { Href, router, usePathname } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const ACTIVE_COLOR = "#8CFF2E";
const INACTIVE_COLOR = "#A7ADB0";
const NAV_BACKGROUND = "#101416";

type TabKey = "home" | "nutrition" | "library" | "profile";

const tabs: { label: string; route: string; key: TabKey; primary?: boolean }[] = [
  { label: "Tập luyện", route: "/home", key: "home", primary: true },
  { label: "Dinh dưỡng", route: "/nutrition", key: "nutrition" },
  { label: "Thư viện", route: "/library", key: "library" },
  { label: "Cá nhân", route: "/profile", key: "profile" },
];

function TabIcon({ name, color }: { name: TabKey; color: string }) {
  const common = {
    width: 20,
    height: 20,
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
          <path d="M6.5 6.5v11" />
          <path d="M17.5 6.5v11" />
          <path d="M3 9v6" />
          <path d="M21 9v6" />
          <path d="M6.5 12h11" />
        </svg>
      );
    case "nutrition":
      return (
        <svg {...common}>
          <path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2" />
          <path d="M7 2v20" />
          <path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7" />
        </svg>
      );
    case "library":
      return (
        <svg {...common}>
          <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
          <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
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

          if (tab.primary) {
            const iconColor = isActive ? "#0D1508" : ACTIVE_COLOR;
            const textColor = isActive ? "#0D1508" : ACTIVE_COLOR;
            return (
              <Pressable
                key={tab.route}
                accessibilityRole="tab"
                accessibilityLabel={tab.label}
                accessibilityState={{ selected: isActive }}
                onPress={() => {
                  if (isActive) return;
                  router.replace(tab.route as Href);
                }}
                style={styles.primaryTabSlot}
              >
                <View
                  style={[
                    styles.primaryPill,
                    isActive ? styles.primaryPillActive : styles.primaryPillIdle,
                  ]}
                >
                  <View style={styles.icon}>
                    <TabIcon name={tab.key} color={iconColor} />
                  </View>
                  <Text
                    numberOfLines={1}
                    style={[styles.primaryLabel, { color: textColor }]}
                  >
                    {tab.label}
                  </Text>
                </View>
              </Pressable>
            );
          }

          const color = isActive ? ACTIVE_COLOR : INACTIVE_COLOR;
          return (
            <Pressable
              key={tab.route}
              accessibilityRole="tab"
              accessibilityLabel={tab.label}
              accessibilityState={{ selected: isActive }}
              onPress={() => {
                if (isActive) return;
                router.replace(tab.route as Href);
              }}
              style={styles.tab}
            >
              <View style={styles.icon}>
                <TabIcon name={tab.key} color={color} />
              </View>
              <Text
                numberOfLines={1}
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
    height: 66,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "#303638",
    backgroundColor: NAV_BACKGROUND,
  },
  primaryTabSlot: {
    flex: 1.25,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  primaryPill: {
    width: "100%",
    height: 48,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    paddingHorizontal: 6,
  },
  primaryPillActive: {
    backgroundColor: ACTIVE_COLOR,
    boxShadow: "0 2px 12px rgba(140, 255, 46, 0.28)",
  } as any,
  primaryPillIdle: {
    backgroundColor: "#162612",
    borderWidth: 1,
    borderColor: "#355C23",
  },
  primaryLabel: {
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "900",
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
    fontSize: 11,
    lineHeight: 14,
    fontWeight: "600",
  },
  activeLabel: {
    fontWeight: "800",
  },
});
