import { initials, useAuthSession } from "@/auth-session";
import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

const colors = {
  muted: "#B8C0B7",
  text: "#ECEFEC",
  green: "#8CFF2E",
  surfaceSoft: "#202628",
  card: "#171C1E",
  line: "#2A3133",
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
  showNotificationDot = false,
  onAvatarPress,
  onBack,
}: SharedHeaderProps) {
  const session = useAuthSession();
  const [notifOpen, setNotifOpen] = useState(false);

  return (
    <>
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
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thông báo và nhắc nhở"
            onPress={() => setNotifOpen(true)}
            style={styles.notification}
            hitSlop={8}
          >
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
          </Pressable>
          <Pressable
            disabled={!onAvatarPress}
            onPress={onAvatarPress}
            style={styles.avatar}
          >
            <Text style={styles.avatarText}>{initials(session?.fullName)}</Text>
          </Pressable>
        </View>
      </View>

      <Modal
        visible={notifOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setNotifOpen(false)}
      >
        <Pressable style={styles.modalOverlay} onPress={() => setNotifOpen(false)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Nhắc nhở hôm nay</Text>
              <Pressable onPress={() => setNotifOpen(false)} hitSlop={8}>
                <Text style={styles.closeText}>✕</Text>
              </Pressable>
            </View>
            <View style={styles.reminderItem}>
              <Text style={styles.reminderBadge}>TẬP LUYỆN</Text>
              <Text style={styles.reminderText}>
                Kiểm tra lịch tập hôm nay và ghi nhận đủ các hiệp tập để giữ chuỗi ngày tập liên tiếp.
              </Text>
              <Pressable
                style={styles.reminderBtn}
                onPress={() => {
                  setNotifOpen(false);
                  router.replace("/home");
                }}
              >
                <Text style={styles.reminderBtnText}>Mở Tập luyện ›</Text>
              </Pressable>
            </View>
            <View style={styles.reminderItem}>
              <Text style={[styles.reminderBadge, { color: "#FF6D35" }]}>DINH DƯỠNG</Text>
              <Text style={styles.reminderText}>
                Ghi nhận bữa ăn hoặc quét ảnh món ăn để theo dõi lượng Calo &amp; Macro trong ngày.
              </Text>
              <Pressable
                style={styles.reminderBtn}
                onPress={() => {
                  setNotifOpen(false);
                  router.replace("/nutrition" as any);
                }}
              >
                <Text style={styles.reminderBtnText}>Mở Dinh dưỡng ›</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.68)",
    justifyContent: "center",
    padding: 20,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 12,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
  },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    color: colors.text,
    fontSize: 17,
    fontWeight: "900",
  },
  closeText: {
    color: colors.muted,
    fontSize: 16,
    fontWeight: "800",
  },
  reminderItem: {
    backgroundColor: "#1F2527",
    borderRadius: 12,
    padding: 12,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },
  reminderBadge: {
    color: colors.green,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  reminderText: {
    color: colors.text,
    fontSize: 13,
    lineHeight: 18,
  },
  reminderBtn: {
    alignSelf: "flex-start",
    paddingTop: 2,
  },
  reminderBtnText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
  },
});
