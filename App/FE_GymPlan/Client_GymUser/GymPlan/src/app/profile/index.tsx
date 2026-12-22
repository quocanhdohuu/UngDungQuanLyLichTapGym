import { DataState } from "@/components/common/data-state";
import { showToast } from "@/components/common/toast";
import { ChangePassword } from "@/components/common/change-password";
import { BodyMetricHistory } from "@/components/common/body-metric-history";
import { useApiData } from "@/hooks/use-api-data";
import { apiRequest } from "@/services/api";
import {
  formatDate,
  formatNumber,
  levelLabel,
  Profile,
  ProfileUpdate,
  userApi,
} from "@/services/user-api";
import { clearAuthSession, getAuthSession, initials } from "@/auth-session";
import { SharedHeader } from "@/components/common/shared-header";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import {
  RefreshControl,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  surface: "#222729",
  soft: "#2C3235",
  line: "#2A3133",
  text: "#ECEFEC",
  muted: "#A6B0A9",
  dim: "#7C857C",
  green: "#8CFF2E",
  greenDark: "#21451E",
  orange: "#FF951F",
  red: "#FF9C9C",
};

function Stepper({
  value,
  unit,
  onChange,
}: {
  value: string;
  unit: string;
  onChange: (value: string) => void;
}) {
  const step = (delta: number) => {
    if (!value.trim() || !Number.isFinite(Number(value))) return;
    onChange(
      String(
        Math.min(
          999.99,
          Math.max(0.1, Math.round((Number(value) + delta) * 100) / 100),
        ),
      ),
    );
  };
  return (
    <View style={styles.stepper}>
      <Pressable style={styles.stepButton} onPress={() => step(-1)}>
        <Text style={styles.stepText}>−</Text>
      </Pressable>
      <View
        style={{ flexDirection: "row", alignItems: "center", flexShrink: 1 }}
      >
        <TextInput
          accessibilityLabel={unit === "cm" ? "Chiều cao" : "Cân nặng"}
          value={value}
          onChangeText={onChange}
          keyboardType="decimal-pad"
          placeholder="—"
          placeholderTextColor={colors.muted}
          style={styles.stepValue}
        />
        <Text style={[styles.stepValue, styles.stepUnit]}> {unit}</Text>
      </View>
      <Pressable style={styles.stepButton} onPress={() => step(1)}>
        <Text style={styles.stepText}>＋</Text>
      </Pressable>
    </View>
  );
}

function OptionRow({
  title,
  options,
  selected,
  onSelect,
}: {
  title: string;
  options: string[];
  selected: string;
  onSelect: (value: string) => void;
}) {
  return (
    <View style={styles.optionSection}>
      <Text style={styles.optionTitle}>{title}</Text>
      <View style={styles.optionRow}>
        {options.map((option) => (
          <Pressable
            key={option}
            onPress={() => onSelect(option)}
            style={[styles.option, option === selected && styles.optionActive]}
          >
            <Text
              style={[
                styles.optionText,
                option === selected && styles.optionTextActive,
              ]}
            >
              {option}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function MenuRow({
  icon,
  title,
  detail,
  accent,
  danger,
  onPress,
}: {
  icon: string;
  title: string;
  detail?: string;
  accent?: boolean;
  danger?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.menuRow}>
      <View
        style={[
          styles.menuIconBox,
          accent && styles.accentIconBox,
          danger && styles.dangerIconBox,
        ]}
      >
        <Text
          style={[
            styles.menuIconText,
            accent && { color: colors.green },
            danger && styles.dangerText,
          ]}
        >
          {icon}
        </Text>
      </View>
      <View style={styles.menuCopy}>
        <Text style={[styles.menuTitle, danger && styles.dangerText]}>
          {title}
        </Text>
        {detail && <Text style={styles.menuDetail}>{detail}</Text>}
      </View>
      <Text style={[styles.menuArrow, danger && styles.dangerText]}>›</Text>
    </Pressable>
  );
}

export default function ProfileScreen() {
  const [changingPassword, setChangingPassword] = useState(false);
  const [viewingHistory, setViewingHistory] = useState(false);

  const state = useApiData(async (signal) => {
    const [profile, activePlan, summary] = await Promise.all([
      userApi.profile(signal),
      userApi.activePlan(signal).catch(() => null),
      userApi.progressSummary(signal).catch(() => null),
    ]);
    return { profile, activePlan, summary };
  });

  const profile = state.data?.profile;
  const activePlan = state.data?.activePlan;
  const summary = state.data?.summary;

  const [fullName, setFullName] = useState("");
  const [gender, setGender] = useState<Profile["gender"]>(null);
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [level, setLevel] = useState("");
  const [goal, setGoal] = useState("");
  const [frequency, setFrequency] = useState("");
  const [loggingOut, setLoggingOut] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName);
    setGender(profile.gender);
    setHeight(profile.height == null ? "" : String(profile.height));
    setWeight(profile.weight == null ? "" : String(profile.weight));
    setLevel(levelLabel(profile.level));
    setGoal(profile.goal || "");
    setFrequency(
      profile.sessionsPerWeek == null ? "" : `${profile.sessionsPerWeek} buổi`,
    );
  }, [profile]);

  const save = async () => {
    if (saving || !profile) return;
    setSaving(true);
    setSaved(false);
    setSaveError(null);
    try {
      const metric = (value: string) => {
        if (!value.trim()) return null;
        const result = Number(value.replace(",", "."));
        if (!Number.isFinite(result) || result <= 0 || result > 999.99)
          throw new Error("Chiều cao/cân nặng không hợp lệ.");
        return result;
      };
      if (!fullName.trim()) throw new Error("Họ tên không được để trống.");
      await userApi.updateProfile({
        fullName: fullName.trim(),
        gender,
        level: level.toUpperCase() as ProfileUpdate["level"],
        goal: goal || null,
        sessionsPerWeek: frequency ? Number.parseInt(frequency, 10) : null,
        height: metric(height),
        weight: metric(weight),
      });
      await state.refresh();
      setSaved(true);
      showToast("Đã lưu thay đổi hồ sơ!", "success");
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Không thể lưu hồ sơ.",
      );
    } finally {
      setSaving(false);
    }
  };

  const logout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    try {
      const session = getAuthSession();
      if (session) {
        await apiRequest("/auth/logout", {
          method: "POST",
          body: JSON.stringify({
            accountId: session.accountId,
            loginSessionId: session.loginSessionId,
          }),
        });
      }
    } catch {
      // Always clear this device session, including when the server is unavailable.
    } finally {
      clearAuthSession();
      router.replace("/");
      setLoggingOut(false);
    }
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView
        refreshControl={
          <RefreshControl
            refreshing={state.loading}
            onRefresh={state.refresh}
            enabled={!saving}
            tintColor={colors.green}
          />
        }
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <SharedHeader
          title="Cá Nhân"
          parentHorizontalPadding={16}
          parentTopPadding={12}
        />

        <DataState {...state} retry={state.refresh} />
        <DataState loading={false} error={saveError} retry={save} />
        {saved && (
          <Text style={styles.savedNotice}>
            Đã lưu thay đổi{state.error ? "; vui lòng thử tải lại hồ sơ" : ""}.
          </Text>
        )}

        {profile && (
          <View pointerEvents={saving ? "none" : "auto"}>
            {/* THÔNG TIN HỒ SƠ */}
            <View style={styles.profileCard}>
              <View style={styles.largeAvatar}>
                <Text style={styles.largeAvatarText}>
                  {initials(profile.fullName)}
                </Text>
                <View style={styles.camera}>
                  <Text style={styles.cameraText}>✓</Text>
                </View>
              </View>
              <View style={styles.profileCopy}>
                <TextInput
                  accessibilityLabel="Họ tên"
                  value={fullName}
                  onChangeText={setFullName}
                  maxLength={100}
                  style={styles.profileName}
                />
                <Text numberOfLines={1} style={styles.email}>
                  {profile.email}
                </Text>
                <Pressable
                  accessibilityLabel="Thay đổi giới tính"
                  onPress={() =>
                    setGender(
                      gender === "MALE"
                        ? "FEMALE"
                        : gender === "FEMALE"
                          ? "OTHER"
                          : "MALE",
                    )
                  }
                >
                  <Text style={styles.genderBadge}>
                    {gender === "MALE"
                      ? "Giới tính: Nam"
                      : gender === "FEMALE"
                        ? "Giới tính: Nữ"
                        : gender === "OTHER"
                          ? "Giới tính: Khác"
                          : "Chưa có giới tính"}
                  </Text>
                </Pressable>
              </View>
            </View>

            {/* LỊCH TẬP & TIẾN ĐỘ (chuyển từ Nav Footer vào Cá nhân) */}
            <View style={styles.sectionCard}>
              <View style={styles.sectionCardHeader}>
                <Text style={styles.sectionCardIcon}>🏋️</Text>
                <Text style={styles.sectionCardTitle}>Lịch tập &amp; Tiến độ</Text>
              </View>
              <MenuRow
                icon="📅"
                accent
                title="Lịch tập của tôi"
                detail={
                  activePlan
                    ? `${activePlan.title} • ${activePlan.completedThisWeek ?? 0}/${activePlan.totalDays} buổi tuần này`
                    : "Chưa có lịch tập đang kích hoạt • Xem gợi ý"
                }
                onPress={() => router.push("/plans")}
              />
              <MenuRow
                icon="📈"
                accent
                title="Tiến độ tập luyện"
                detail={
                  summary
                    ? `${summary.totalSessions} buổi • ${formatNumber(summary.totalVolumeTon)} tấn • Chuỗi ${summary.currentStreak} ngày`
                    : "Thống kê buổi tập, khối lượng và Personal Record"
                }
                onPress={() => router.push("/progress")}
              />
              <MenuRow
                icon="◷"
                title="Lịch sử tập luyện"
                detail="Xem chi tiết các buổi tập đã hoàn thành"
                onPress={() => router.push("/history")}
              />
            </View>

            {/* THÔNG TIN THỂ TRẠNG */}
            <View style={styles.sectionCard}>
              <View style={styles.cardTitleRow}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xem chi tiết thể trạng"
                  onPress={() => setViewingHistory(true)}
                  style={styles.cardTitleGroup}
                >
                  <Text style={styles.cardTitleIcon}>▣</Text>
                  <View>
                    <Text style={styles.cardTitle}>Thông tin thể trạng</Text>
                    <Text style={styles.updated}>
                      {profile.bodyMetricUpdatedAt
                        ? `Cập nhật: ${formatDate(profile.bodyMetricUpdatedAt)}`
                        : "Chưa có chỉ số"}
                    </Text>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chi tiết thể trạng"
                  onPress={() => setViewingHistory(true)}
                  style={styles.detailLink}
                >
                  <Text style={styles.detailLinkText}>Chi tiết ›</Text>
                </Pressable>
              </View>

              <View style={styles.measureRow}>
                <View style={styles.measure}>
                  <Text style={styles.measureLabel}>Chiều cao</Text>
                  <Stepper value={height} unit="cm" onChange={setHeight} />
                </View>
                <View style={styles.measure}>
                  <Text style={styles.measureLabel}>Cân nặng</Text>
                  <Stepper value={weight} unit="kg" onChange={setWeight} />
                </View>
              </View>

              <OptionRow
                title="TRÌNH ĐỘ LUYỆN TẬP"
                options={["Beginner", "Intermediate", "Advanced"]}
                selected={level}
                onSelect={setLevel}
              />
              <OptionRow
                title="MỤC TIÊU CHÍNH"
                options={Array.from(
                  new Set([
                    "Tăng cơ",
                    "Giảm mỡ",
                    "Sức bền",
                    ...(goal ? [goal] : []),
                  ]),
                )}
                selected={goal}
                onSelect={setGoal}
              />
              <OptionRow
                title="TẦN SUẤT TẬP / TUẦN"
                options={Array.from(
                  new Set([
                    "3 buổi",
                    "4 buổi",
                    "5 buổi",
                    "6 buổi",
                    ...(frequency ? [frequency] : []),
                  ]),
                )}
                selected={frequency}
                onSelect={setFrequency}
              />
            </View>

            <Pressable
              style={styles.saveButton}
              onPress={save}
              disabled={saving || state.loading}
            >
              <Text style={styles.saveText}>
                {saving ? "ĐANG LƯU..." : "✓ LƯU THAY ĐỔI"}
              </Text>
            </Pressable>
          </View>
        )}

        {/* CÀI ĐẶT TÀI KHOẢN */}
        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHeader}>
            <Text style={styles.sectionCardIcon}>⚙️</Text>
            <Text style={styles.sectionCardTitle}>Cài đặt tài khoản</Text>
          </View>
          <MenuRow
            icon="🔒"
            title="Đổi mật khẩu & Bảo mật"
            onPress={() => setChangingPassword(true)}
          />
          <MenuRow
            icon="⇥"
            title={loggingOut ? "Đang đăng xuất..." : "Đăng xuất"}
            danger
            onPress={logout}
          />
        </View>
      </ScrollView>

      <ChangePassword
        visible={changingPassword}
        onClose={() => setChangingPassword(false)}
      />
      <BodyMetricHistory
        visible={viewingHistory}
        onClose={() => setViewingHistory(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 96 },
  savedNotice: {
    color: colors.green,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 10,
  },
  profileCard: {
    borderRadius: 15,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  largeAvatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: "#293831",
    borderWidth: 3,
    borderColor: "#364A3E",
    alignItems: "center",
    justifyContent: "center",
    position: "relative",
  },
  largeAvatarText: { color: colors.text, fontSize: 21, fontWeight: "900" },
  camera: {
    position: "absolute",
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
  },
  cameraText: { color: "#13200E", fontSize: 12, fontWeight: "900" },
  profileCopy: { flex: 1, marginLeft: 14, minWidth: 0 },
  profileName: { color: colors.text, fontSize: 17, fontWeight: "900", paddingVertical: 0 },
  email: { color: colors.muted, fontSize: 13, marginTop: 4 },
  genderBadge: {
    color: colors.green,
    backgroundColor: colors.surface,
    alignSelf: "flex-start",
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 4,
    fontSize: 11,
    fontWeight: "800",
    marginTop: 8,
  },

  sectionCard: {
    borderRadius: 15,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 15,
    marginBottom: 16,
  },
  sectionCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionCardIcon: { fontSize: 16 },
  sectionCardTitle: { color: colors.text, fontSize: 16, fontWeight: "900" },

  menuRow: {
    minHeight: 58,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
  },
  menuIconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  accentIconBox: {
    backgroundColor: "#172914",
    borderWidth: 1,
    borderColor: "#2C4B24",
  },
  dangerIconBox: { backgroundColor: "#3D1F21" },
  menuIconText: { color: colors.text, fontSize: 17 },
  menuCopy: { flex: 1, minWidth: 0 },
  menuTitle: { color: colors.text, fontSize: 14, fontWeight: "800" },
  menuDetail: { color: colors.muted, fontSize: 12, marginTop: 2 },
  menuArrow: { color: colors.muted, fontSize: 22, fontWeight: "700" },
  dangerText: { color: colors.red },

  cardTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  cardTitleGroup: { flexDirection: "row", alignItems: "center", gap: 9, flexShrink: 1 },
  cardTitleIcon: { color: colors.green, fontSize: 17 },
  cardTitle: { color: colors.text, fontSize: 16, fontWeight: "900" },
  updated: { color: colors.muted, fontSize: 11, marginTop: 2 },
  detailLink: {
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
    backgroundColor: colors.surface,
  },
  detailLinkText: {
    color: colors.green,
    fontSize: 12,
    fontWeight: "800",
  },
  measureRow: { flexDirection: "row", gap: 10, marginBottom: 14 },
  measure: {
    flex: 1,
    backgroundColor: colors.surface,
    borderRadius: 11,
    padding: 11,
  },
  measureLabel: { color: colors.muted, fontSize: 12, marginBottom: 8, fontWeight: "700" },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  stepButton: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: colors.soft,
    alignItems: "center",
    justifyContent: "center",
  },
  stepText: { color: colors.text, fontSize: 18, lineHeight: 20 },
  stepValue: { color: colors.text, fontSize: 14, fontWeight: "900" },
  stepUnit: { fontSize: 13, fontWeight: "700", color: colors.muted },
  optionSection: { marginBottom: 14 },
  optionTitle: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  optionRow: { flexDirection: "row", gap: 7, flexWrap: "wrap" },
  option: {
    flex: 1,
    minWidth: 72,
    minHeight: 36,
    borderRadius: 9,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  optionActive: { backgroundColor: colors.green },
  optionText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    textAlign: "center",
  },
  optionTextActive: { color: "#15230C", fontWeight: "900" },
  saveButton: {
    height: 48,
    borderRadius: 13,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 16,
  },
  saveText: { color: "#12210A", fontSize: 14, fontWeight: "900" },
});
