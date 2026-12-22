import { API_BASE_URL } from "@/services/api";
import { setAuthSession, useAuthSession } from "@/auth-session";
import { AppIcon, AppIconName } from "@/components/common/app-icon";
import { showToast } from "@/components/common/toast";
import { Redirect, router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Image,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type AuthMode = "login" | "register";

const GREEN = "#8CFF2E";
const colors = {
  background: "#080A0C",
  card: "#101416",
  input: "#202427",
  surface: "#171B1D",
  border: "#3A4044",
  text: "#F5F7F8",
  secondary: "#A7ADB0",
  muted: "#7D878B",
};

function AuthLogo() {
  return (
    <View style={styles.logoBlock}>
      <View style={styles.logoMark}>
        <Image
          source={require("../components/image/logo.png")}
          style={styles.logoImage}
          resizeMode="contain"
        />
      </View>
      <Text style={styles.brand}>GYMFORLIFE</Text>
      <Text style={styles.slogan}>STRONGER • HEALTHIER • HAPPIER</Text>
    </View>
  );
}

function AuthTabs({
  mode,
  onChange,
}: {
  mode: AuthMode;
  onChange: (mode: AuthMode) => void;
}) {
  return (
    <View style={styles.tabs}>
      {(["login", "register"] as const).map((tab) => (
        <Pressable
          key={tab}
          onPress={() => onChange(tab)}
          style={[styles.tab, mode === tab && styles.activeTab]}
        >
          <Text style={[styles.tabText, mode === tab && styles.activeTabText]}>
            {tab === "login" ? "Đăng nhập" : "Đăng ký"}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

function AuthInput({
  label,
  value,
  onChangeText,
  icon,
  secureTextEntry,
  onToggleSecure,
  error,
  placeholder,
  keyboardType,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  icon: AppIconName;
  secureTextEntry?: boolean;
  onToggleSecure?: () => void;
  error?: string;
  placeholder?: string;
  keyboardType?: "default" | "email-address";
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.inputShell, error && styles.inputError]}>
        <View style={styles.glyphWrap}>
          <AppIcon name={icon} size={16} color="#C8D6C7" />
        </View>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.muted}
          secureTextEntry={secureTextEntry}
          autoCapitalize="none"
          keyboardType={keyboardType}
          style={styles.input}
        />
        {onToggleSecure && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={secureTextEntry ? "Hiện mật khẩu" : "Ẩn mật khẩu"}
            onPress={onToggleSecure}
            hitSlop={10}
          >
            <AppIcon
              name={secureTextEntry ? "eye" : "eye-off"}
              size={16}
              color="#C8E5C0"
            />
          </Pressable>
        )}
      </View>
      {!!error && <Text style={styles.errorText}>{error}</Text>}
    </View>
  );
}

function Checkbox({
  checked,
  onPress,
}: {
  checked: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.checkbox, checked && styles.checked]}
    >
      {checked && <AppIcon name="check" size={11} color="#15210D" />}
    </Pressable>
  );
}

function AuthDivider({ register }: { register: boolean }) {
  return (
    <View style={styles.dividerRow}>
      <View style={styles.divider} />
      <Text style={styles.dividerText}>
        {register ? "HOẶC ĐĂNG KÝ VỚI" : "HOẶC TIẾP TỤC VỚI"}
      </Text>
      <View style={styles.divider} />
    </View>
  );
}

function SocialLoginButtons({ onSocialPress }: { onSocialPress: (provider: string) => void }) {
  return (
    <View style={styles.socialRow}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đăng nhập với Google"
        style={styles.socialButton}
        onPress={() => onSocialPress("Google")}
      >
        <Image
          source={require("../components/image/logoGoogle.png")}
          style={styles.imageGoogle}
          resizeMode="contain"
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đăng nhập với Apple"
        style={styles.socialButton}
        onPress={() => onSocialPress("Apple")}
      >
        <Image
          source={require("../components/image/logoApple.png")}
          style={styles.imageApple}
          resizeMode="contain"
        />
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Đăng nhập với Facebook"
        style={styles.socialButton}
        onPress={() => onSocialPress("Facebook")}
      >
        <Text style={[styles.socialIcon, { color: "#1877F2" }]}>f</Text>
      </Pressable>
    </View>
  );
}

function AuthFooter({
  register,
  onPress,
}: {
  register: boolean;
  onPress: () => void;
}) {
  return (
    <View style={styles.footer}>
      <Text style={styles.footerPrompt}>
        {register ? "Đã có tài khoản? " : "Chưa có tài khoản? "}
        <Text onPress={onPress} style={styles.greenText}>
          {register ? "Đăng nhập ngay" : "Đăng ký ngay"}
        </Text>
      </Text>
      <View style={styles.performance}>
        <AppIcon name="flame" size={13} color="#FF6B22" />
        <Text style={styles.performanceText}>READY FOR PEAK PERFORMANCE</Text>
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const session = useAuthSession();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [remember, setRemember] = useState(true);
  const [terms, setTerms] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [legalModal, setLegalModal] = useState<"terms" | "privacy" | null>(null);

  if (session) {
    return <Redirect href="/home" />;
  }

  const submit = async () => {
    const nextErrors: Record<string, string> = {};
    setFormError(null);
    if (mode === "login") {
      if (!email.trim() || !email.includes("@")) nextErrors.email = "Email không hợp lệ.";
      if (!password) nextErrors.password = "Vui lòng nhập mật khẩu.";
    } else {
      if (!name.trim()) nextErrors.name = "Vui lòng nhập họ và tên.";
      if (!email.trim() || !email.includes("@")) nextErrors.email = "Email không hợp lệ.";
      if (password.length < 6)
        nextErrors.password = "Mật khẩu phải có ít nhất 6 ký tự.";
      if (password !== confirmPassword)
        nextErrors.confirm = "Mật khẩu xác nhận không khớp.";
      if (!terms) nextErrors.terms = "Vui lòng đồng ý với điều khoản sử dụng.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);

    try {
      const response = await fetch(
        `${API_BASE_URL}/auth/${mode === "login" ? "login" : "register"}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            ...(mode === "register"
              ? {
                  fullName: name.trim(),
                  email: email.trim(),
                  password,
                  confirmPassword,
                  agreeTerms: terms,
                }
              : {
                  email: email.trim(),
                  password,
                }),
          }),
        },
      );

      const data = await response.json().catch(() => null);

      if (!response.ok) {
        const message =
          data?.message ||
          (mode === "register"
            ? "Đăng ký thất bại. Vui lòng thử lại."
            : "Email hoặc mật khẩu không chính xác.");
        throw new Error(message);
      }

      if (mode === "register") {
        const message = data?.message || "Đăng ký tài khoản thành công.";
        setMode("login");
        setPassword("");
        setConfirmPassword("");
        setErrors({});
        setFormError(null);
        showToast(message, "success");
        return;
      }

      const role = String(
        data?.data?.role ?? data?.role ?? data?.user?.role ?? "",
      ).toUpperCase();

      if (role === "GYM_USER") {
        const accountId = Number(data?.data?.accountId ?? data?.accountId);
        const loginSessionId = Number(
          data?.data?.loginSessionId ?? data?.loginSessionId,
        );

        const user = data?.data ?? data;
        const profileId = Number(user.profileId);
        if (
          ![accountId, profileId, loginSessionId].every(
            (id) => Number.isSafeInteger(id) && id > 0,
          ) ||
          !user.accessToken
        ) {
          throw new Error(
            "Thông tin phiên đăng nhập không đầy đủ. Vui lòng đăng nhập lại.",
          );
        }
        setAuthSession(
          {
            accountId,
            profileId,
            loginSessionId,
            accessToken: user.accessToken,
            username: user.username,
            email: user.email,
            fullName: user.fullName,
            gender: user.gender,
            level: user.level,
            goal: user.goal,
            sessionsPerWeek: user.sessionsPerWeek,
          },
          remember,
        );
        router.replace("/home");
        return;
      }

      if (role === "ADMIN") {
        Alert.alert(
          "Tài khoản Quản trị",
          "Tài khoản ADMIN vui lòng đăng nhập trên trang quản trị.",
        );
        return;
      }

      throw new Error("Tài khoản không có quyền truy cập ứng dụng.");
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Đăng nhập thất bại.";
      setFormError(message);
    } finally {
      setLoading(false);
    }
  };

  const register = mode === "register";
  return (
    <View style={styles.screen}>
      <SafeAreaView style={styles.safeArea}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.card}>
            <AuthLogo />
            <AuthTabs
              mode={mode}
              onChange={(nextMode) => {
                setMode(nextMode);
                setErrors({});
                setFormError(null);
              }}
            />

            {!!formError && (
              <View style={styles.formErrorBox}>
                <Text style={styles.formErrorText}>{formError}</Text>
              </View>
            )}

            {register && (
              <AuthInput
                label="HỌ VÀ TÊN"
                value={name}
                onChangeText={setName}
                icon="user"
                placeholder="Nhập họ và tên"
                error={errors.name}
              />
            )}
            <AuthInput
              label="EMAIL"
              value={email}
              onChangeText={setEmail}
              icon="mail"
              placeholder="Nhập địa chỉ email"
              keyboardType="email-address"
              error={errors.email}
            />
            <AuthInput
              label="MẬT KHẨU"
              value={password}
              onChangeText={setPassword}
              icon="lock"
              placeholder="Nhập mật khẩu"
              secureTextEntry={!showPassword}
              onToggleSecure={() => setShowPassword(!showPassword)}
              error={errors.password}
            />
            {register && (
              <AuthInput
                label="XÁC NHẬN MẬT KHẨU"
                value={confirmPassword}
                onChangeText={setConfirmPassword}
                icon="lock"
                placeholder="Nhập lại mật khẩu"
                secureTextEntry={!showConfirm}
                onToggleSecure={() => setShowConfirm(!showConfirm)}
                error={errors.confirm}
              />
            )}
            {!register ? (
              <View style={styles.rememberRow}>
                <Pressable
                  onPress={() => setRemember(!remember)}
                  style={styles.rememberGroup}
                >
                  <Checkbox
                    checked={remember}
                    onPress={() => setRemember(!remember)}
                  />
                  <Text style={styles.smallText}>Ghi nhớ đăng nhập</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/auth/forgot-password")}
                  hitSlop={8}
                >
                  <Text style={styles.greenText}>Quên mật khẩu?</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.termsRow}>
                <Checkbox checked={terms} onPress={() => setTerms(!terms)} />
                <Text style={styles.termsText}>
                  Tôi đồng ý với{" "}
                  <Text
                    style={styles.link}
                    onPress={() => setLegalModal("terms")}
                  >
                    Điều khoản sử dụng
                  </Text>{" "}
                  và{" "}
                  <Text
                    style={styles.link}
                    onPress={() => setLegalModal("privacy")}
                  >
                    Chính sách bảo mật
                  </Text>{" "}
                  của GYMFORLIFE.
                </Text>
              </View>
            )}
            {!!errors.terms && (
              <Text style={[styles.errorText, { marginBottom: 10 }]}>
                {errors.terms}
              </Text>
            )}
            <Pressable
              onPress={submit}
              style={[styles.primaryButton, loading && { opacity: 0.6 }]}
              disabled={loading}
            >
              <Text style={styles.primaryText}>
                {loading
                  ? register
                    ? "ĐANG TẠO TÀI KHOẢN..."
                    : "ĐANG ĐĂNG NHẬP..."
                  : register
                    ? "TẠO TÀI KHOẢN  →"
                    : "ĐĂNG NHẬP  →"}
              </Text>
            </Pressable>
            <AuthDivider register={register} />
            <SocialLoginButtons
              onSocialPress={(provider) =>
                showToast(
                  `Đăng nhập bằng ${provider} đang được phát triển. Vui lòng dùng Email.`,
                  "info",
                )
              }
            />
            <AuthFooter
              register={register}
              onPress={() => {
                setMode(register ? "login" : "register");
                setErrors({});
                setFormError(null);
              }}
            />
          </View>
        </ScrollView>
      </SafeAreaView>

      <Modal
        visible={legalModal !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setLegalModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>
              {legalModal === "terms"
                ? "Điều khoản sử dụng"
                : "Chính sách bảo mật"}
            </Text>
            <Text style={styles.modalBody}>
              {legalModal === "terms"
                ? "GYMFORLIFE hỗ trợ quản lý lịch tập luyện, theo dõi tiến độ và ước lượng dinh dưỡng mang tính tham khảo. Người dùng tự chịu trách nhiệm lựa chọn mức tạ và cường độ phù hợp với tình trạng sức khỏe cá nhân."
                : "Thông tin hồ sơ, chỉ số cơ thể, nhật ký buổi tập và bữa ăn của bạn chỉ được lưu trữ nhằm cá nhân hóa lộ trình tập luyện trong hệ thống GYMFORLIFE và không chia sẻ cho bên thứ ba."}
            </Text>
            <Pressable
              style={styles.modalCloseBtn}
              onPress={() => setLegalModal(null)}
            >
              <Text style={styles.modalCloseText}>Đã hiểu</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  safeArea: { flex: 1, width: "100%", backgroundColor: colors.background },
  scrollView: { flex: 1, width: "100%" },
  scrollContent: {
    flexGrow: 1,
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
  },
  card: {
    width: "100%",
    maxWidth: 460,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  logoBlock: { alignItems: "center", marginBottom: 18 },
  logoMark: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: "#1D2425",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 9,
  },
  imageApple: {
    width: 18,
    height: 18,
    tintColor: "#FFFFFF",
  },
  imageGoogle: {
    width: 18,
    height: 18,
  },
  logoImage: {
    width: 48,
    height: 48,
  },
  brand: {
    color: colors.text,
    fontSize: 20,
    fontWeight: "900",
    letterSpacing: -0.3,
  },
  slogan: {
    color: GREEN,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginTop: 4,
  },
  tabs: {
    height: 40,
    backgroundColor: colors.surface,
    borderRadius: 10,
    flexDirection: "row",
    padding: 4,
    marginBottom: 16,
  },
  tab: {
    flex: 1,
    borderRadius: 7,
    alignItems: "center",
    justifyContent: "center",
  },
  activeTab: { backgroundColor: GREEN },
  tabText: { color: colors.secondary, fontSize: 13, fontWeight: "700" },
  activeTabText: { color: "#101510", fontWeight: "900" },
  formErrorBox: {
    backgroundColor: "#2C1618",
    borderWidth: 1,
    borderColor: "#E05252",
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 12,
  },
  formErrorText: {
    color: "#FFB4B4",
    fontSize: 12,
    fontWeight: "700",
    lineHeight: 17,
  },
  field: { marginBottom: 12 },
  label: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 6,
  },
  inputShell: {
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.input,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    gap: 10,
  },
  inputError: { borderWidth: 1, borderColor: "#FF6B6B" },
  glyphWrap: { width: 20, alignItems: "center", justifyContent: "center" },
  input: { flex: 1, color: colors.text, fontSize: 14, paddingVertical: 0 },
  errorText: { color: "#FF8585", fontSize: 11, marginTop: 4 },
  rememberRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 4,
    marginBottom: 18,
  },
  rememberGroup: { flexDirection: "row", alignItems: "center", gap: 8 },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    backgroundColor: colors.input,
    borderWidth: 1,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checked: { backgroundColor: GREEN, borderColor: GREEN },
  smallText: { color: colors.secondary, fontSize: 12 },
  greenText: { color: GREEN, fontSize: 12, fontWeight: "700" },
  termsRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 9,
    marginTop: 4,
    marginBottom: 14,
  },
  termsText: { flex: 1, color: colors.text, fontSize: 12, lineHeight: 18 },
  link: { color: GREEN, textDecorationLine: "underline", fontWeight: "700" },
  primaryButton: {
    height: 46,
    borderRadius: 11,
    backgroundColor: GREEN,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  primaryText: { color: "#121911", fontSize: 14, fontWeight: "900" },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 14,
  },
  divider: { height: 1, flex: 1, backgroundColor: "#303638" },
  dividerText: { color: "#C0A967", fontSize: 10, fontWeight: "700" },
  socialRow: { flexDirection: "row", gap: 10 },
  socialButton: {
    flex: 1,
    height: 42,
    backgroundColor: colors.surface,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "#252B2D",
  },
  socialIcon: { fontSize: 20, fontWeight: "900" },
  footer: { alignItems: "center", marginTop: 22 },
  footerPrompt: { color: colors.secondary, fontSize: 12, textAlign: "center" },
  performance: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginTop: 12,
  },
  performanceText: {
    color: "#C7D3C5",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.72)",
    justifyContent: "center",
    padding: 24,
  },
  modalCard: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#2B3335",
    padding: 20,
    maxWidth: 420,
    width: "100%",
    alignSelf: "center",
    gap: 12,
  },
  modalTitle: {
    color: colors.text,
    fontSize: 18,
    fontWeight: "900",
  },
  modalBody: {
    color: colors.secondary,
    fontSize: 13,
    lineHeight: 20,
  },
  modalCloseBtn: {
    backgroundColor: GREEN,
    borderRadius: 10,
    height: 42,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  modalCloseText: {
    color: "#121911",
    fontSize: 14,
    fontWeight: "900",
  },
});
