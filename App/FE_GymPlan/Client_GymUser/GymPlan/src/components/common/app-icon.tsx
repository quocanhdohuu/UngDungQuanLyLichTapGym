import { SymbolView } from "expo-symbols";

export type AppIconName =
  | "mail"
  | "lock"
  | "user"
  | "eye"
  | "eye-off"
  | "dumbbell"
  | "flame"
  | "scale"
  | "trophy"
  | "calendar"
  | "clock"
  | "search"
  | "bookmark"
  | "bookmark-filled"
  | "chevron-right"
  | "chevron-up"
  | "chevron-down"
  | "arrow-left"
  | "check"
  | "filter"
  | "sparkles"
  | "chart"
  | "list"
  | "trash";

const SYMBOL_MAP: Record<AppIconName, { ios: string; android: string; web: string }> = {
  mail: { ios: "envelope", android: "mail", web: "mail" },
  lock: { ios: "lock", android: "lock", web: "lock" },
  user: { ios: "person", android: "person", web: "person" },
  eye: { ios: "eye", android: "visibility", web: "visibility" },
  "eye-off": { ios: "eye.slash", android: "visibility_off", web: "visibility_off" },
  dumbbell: { ios: "dumbbell.fill", android: "fitness_center", web: "fitness_center" },
  flame: { ios: "flame.fill", android: "local_fire_department", web: "local_fire_department" },
  scale: { ios: "scalemass.fill", android: "monitor_weight", web: "monitor_weight" },
  trophy: { ios: "trophy.fill", android: "emoji_events", web: "emoji_events" },
  calendar: { ios: "calendar", android: "calendar_month", web: "calendar_month" },
  clock: { ios: "clock", android: "schedule", web: "schedule" },
  search: { ios: "magnifyingglass", android: "search", web: "search" },
  bookmark: { ios: "bookmark", android: "bookmark_border", web: "bookmark_border" },
  "bookmark-filled": { ios: "bookmark.fill", android: "bookmark", web: "bookmark" },
  "chevron-right": { ios: "chevron.right", android: "chevron_right", web: "chevron_right" },
  "chevron-up": { ios: "chevron.up", android: "expand_less", web: "expand_less" },
  "chevron-down": { ios: "chevron.down", android: "expand_more", web: "expand_more" },
  "arrow-left": { ios: "chevron.left", android: "arrow_back", web: "arrow_back" },
  check: { ios: "checkmark", android: "check", web: "check" },
  filter: { ios: "line.3.horizontal.decrease", android: "filter_list", web: "filter_list" },
  sparkles: { ios: "sparkles", android: "auto_awesome", web: "auto_awesome" },
  chart: { ios: "chart.line.uptrend.xyaxis", android: "trending_up", web: "trending_up" },
  list: { ios: "list.bullet", android: "format_list_bulleted", web: "format_list_bulleted" },
  trash: { ios: "trash", android: "delete", web: "delete" },
};

export function AppIcon({
  name,
  size = 18,
  color = "#ECEFEC",
}: {
  name: AppIconName;
  size?: number;
  color?: string;
}) {
  return (
    <SymbolView
      name={SYMBOL_MAP[name] as any}
      tintColor={color}
      size={size}
      style={{ width: size, height: size }}
    />
  );
}
