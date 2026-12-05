import { initials, useAuthSession } from "@/auth-session";
import { SymbolView } from "expo-symbols";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";

const colors = {
  muted: "#B8C0B7",
  text: "#ECEFEC",
  green: "#8CFF2E",
};

type SharedHeaderProps = {
  title: string;
  parentHorizontalPadding: number;
  parentTopPadding: number;
  showNotificationDot?: boolean;
  onAvatarPress?: () => void;
};

export function SharedHeader({
  title,
  parentHorizontalPadding,
  parentTopPadding,
  showNotificationDot = true,
  onAvatarPress,
}: SharedHeaderProps) {
  const session = useAuthSession();
  return (
    <View
      style={[
        styles.header,
        {
          marginHorizontal: -parentHorizontalPadding,
          marginTop: -parentTopPadding,
        },
      ]}
    >
      <View style={styles.brandRow}>
        <Image
          source={require("../../components/image/logo.png")}
          style={styles.logo}
          resizeMode="contain"
        />
        <View>
          <Text style={styles.brand}>GYMFORLIFE</Text>
          <Text style={styles.pageTitle}>{title}</Text>
        </View>
      </View>
      <View style={styles.headerActions}>
        <View style={styles.notification}>
          {Platform.OS === "web" ? (
            <svg
              width={21}
              height={21}
              viewBox="0 0 24 24"
              fill="none"
              stroke={colors.muted}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
              <path d="M13.73 21a2 2 0 0 1-3.46 0" />
            </svg>
          ) : (
            <SymbolView
              name={{
                ios: "bell",
                android: "notifications",
                web: "notifications",
              }}
              tintColor={colors.muted}
              size={21}
            />
          )}
          {showNotificationDot && <View style={styles.notificationDot} />}
        </View>
        <Pressable
          disabled={!onAvatarPress}
          onPress={onAvatarPress}
          style={styles.avatar}
        >
          <Text style={styles.avatarText}>{initials(session?.fullName)}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    height: 58,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 17,
    marginBottom: 39,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 39,
    height: 39,
  },
  brand: {
    color: colors.green,
    fontSize: 13,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 23,
    fontWeight: "900",
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 22,
  },
  notification: {
    position: "relative",
    padding: 4,
  },
  notificationDot: {
    position: "absolute",
    width: 8,
    height: 8,
    borderRadius: 5,
    backgroundColor: colors.green,
    top: 1,
    right: 0,
  },
  avatar: {
    width: 37,
    height: 37,
    borderRadius: 19,
    backgroundColor: "#29332D",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: {
    color: colors.text,
    fontSize: 12,
    fontWeight: "800",
  },
});
