import { initials, useAuthSession } from "@/auth-session";
import { SymbolView } from "expo-symbols";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";

const colors = {
  muted: "#B8C0B7",
  text: "#ECEFEC",
  green: "#8CFF2E",
  surfaceSoft: "#202628",
};

type SharedHeaderProps = {
  title: string;
  parentHorizontalPadding: number;
  parentTopPadding: number;
  showNotificationDot?: boolean;
  onAvatarPress?: () => void;
  onBack?: () => void;
};

export function SharedHeader({
  title,
  parentHorizontalPadding,
  parentTopPadding,
  showNotificationDot = true,
  onAvatarPress,
  onBack,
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
        {onBack ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Quay lại"
            onPress={onBack}
            style={styles.backBtn}
            hitSlop={8}
          >
            <Text style={styles.backIcon}>‹</Text>
          </Pressable>
        ) : (
          <Image
            source={require("../../components/image/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        )}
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
    paddingHorizontal: 16,
    marginBottom: 20,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 11,
    backgroundColor: colors.surfaceSoft,
    borderWidth: 1,
    borderColor: "#30383A",
    alignItems: "center",
    justifyContent: "center",
  },
  backIcon: {
    color: colors.green,
    fontSize: 24,
    fontWeight: "800",
    lineHeight: 26,
    marginTop: -2,
  },
  logo: {
    width: 38,
    height: 38,
  },
  brand: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.7,
  },
  pageTitle: {
    color: colors.text,
    fontSize: 21,
    fontWeight: "900",
    marginTop: 1,
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
