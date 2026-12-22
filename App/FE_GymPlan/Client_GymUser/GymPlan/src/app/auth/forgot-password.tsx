import { AppIcon } from "@/components/common/app-icon";
import { showToast } from "@/components/common/toast";
import { router } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#080A0C",
  card: "#101416",
  input: "#202427",
  border: "#2A3133",
  text: "#F5F7F8",
  muted: "#9EA7AA",
  green: "#8CFF2E",
};

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = () => {
    if (!email.trim() || !email.includes("@")) {
      setError("Vui lòng nhập địa chỉ email hợp lệ.");
      return;
    }
    setError(null);
    setSubmitted(true);
    showToast("Đã ghi nhận yêu cầu hỗ trợ khôi phục mật khẩu.", "info");
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Pressable
          accessibilityRole="button"
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
          style={styles.backBtn}
        >
          <AppIcon name="arrow-left" size={18} color={colors.green} />
          <Text style={styles.backText}>Quay lại đăng nhập</Text>
        </Pressable>

        <View style={styles.card}>
          <View style={styles.iconBox}>
            <AppIcon name="lock" size={26} color={colors.green} />
          </View>
          <Text style={styles.title}>Quên mật khẩu?</Text>
          <Text style={styles.subtitle}>
            Nhập email tài khoản của bạn. Hiện tại tính năng tự động gửi mã OTP qua email đang được hoàn thiện, quản trị viên sẽ hỗ trợ cấp lại mật khẩu cho bạn.
          </Text>

          <Text style={styles.label}>EMAIL TÀI KHOẢN</Text>
          <View style={[styles.inputShell, error && styles.inputError]}>
            <AppIcon name="mail" size={16} color="#C8D6C7" />
            <TextInput
              value={email}
              onChangeText={(val) => {
                setEmail(val);
                if (error) setError(null);
              }}
              placeholder="name@example.com"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              style={styles.input}
            />
          </View>
          {!!error && <Text style={styles.errorText}>{error}</Text>}

          {submitted && (
            <View style={styles.noticeBox}>
              <Text style={styles.noticeTitle}>Yêu cầu đã được ghi nhận</Text>
              <Text style={styles.noticeText}>
                Vui lòng liên hệ quản trị viên phòng tập kèm email <Text style={{ color: colors.text, fontWeight: "700" }}>{email.trim()}</Text> để được đặt lại mật khẩu an toàn. Nếu vẫn nhớ mật khẩu cũ, bạn có thể đổi mật khẩu trực tiếp trong mục Cá nhân sau khi đăng nhập.
              </Text>
            </View>
          )}

          <Pressable style={styles.primaryBtn} onPress={handleSubmit}>
            <Text style={styles.primaryText}>GỬI YÊU CẦU HỖ TRỢ</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 32,
    maxWidth: 460,
    width: "100%",
    alignSelf: "center",
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingVertical: 8,
    marginBottom: 18,
  },
  backText: {
    color: colors.green,
    fontSize: 14,
    fontWeight: "800",
  },
  card: {
    backgroundColor: colors.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
  },
  iconBox: {
    width: 52,
    height: 52,
    borderRadius: 14,
    backgroundColor: "#172914",
    borderWidth: 1,
    borderColor: "#2C4B24",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  title: {
    color: colors.text,
    fontSize: 22,
    fontWeight: "900",
    marginBottom: 8,
  },
  subtitle: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 20,
    marginBottom: 18,
  },
  label: {
    color: colors.text,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    marginBottom: 7,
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
  inputError: {
    borderWidth: 1,
    borderColor: "#FF6B6B",
  },
  input: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
    paddingVertical: 0,
  },
  errorText: {
    color: "#FF8585",
    fontSize: 12,
    marginTop: 6,
  },
  noticeBox: {
    marginTop: 14,
    backgroundColor: "#152414",
    borderWidth: 1,
    borderColor: "#2C4B24",
    borderRadius: 12,
    padding: 12,
    gap: 4,
  },
  noticeTitle: {
    color: colors.green,
    fontSize: 13,
    fontWeight: "800",
  },
  noticeText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  primaryBtn: {
    height: 46,
    borderRadius: 11,
    backgroundColor: colors.green,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  primaryText: {
    color: "#121911",
    fontSize: 14,
    fontWeight: "900",
  },
});
