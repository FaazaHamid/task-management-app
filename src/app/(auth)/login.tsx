import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function LoginScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const router = useRouter();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleLogin = async (overrideEmail?: string, overridePass?: string) => {
    const targetEmail = (overrideEmail ?? email).trim();
    const targetPass = overridePass ?? password;

    if (!targetEmail || !targetPass) {
      showAlert("Perhatian", "Harap masukkan email dan password.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: targetEmail,
      password: targetPass,
    });
    setLoading(false);

    if (error) {
      showAlert("Gagal Masuk", error.message);
      return;
    }

    router.replace("/(tabs)");
  };

  const handleRegister = async () => {
    if (!fullName.trim() || !email.trim() || !password) {
      showAlert("Perhatian", "Harap lengkapi nama, email, dan password.");
      return;
    }
    if (password.length < 6) {
      showAlert("Perhatian", "Password minimal 6 karakter.");
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: fullName.trim(), role: "user" },
      },
    });
    setLoading(false);

    if (error) {
      showAlert("Gagal Daftar", error.message);
      return;
    }

    showAlert(
      "Berhasil",
      "Akun berhasil dibuat! Silakan masuk menggunakan email dan password Anda.",
    );
    setMode("login");
  };

  const handleForgotPassword = async () => {
    const targetEmail = email.trim();
    if (!targetEmail) {
      showAlert("Lupa Password", "Masukkan alamat email Anda terlebih dahulu.");
      return;
    }

    const redirectTo =
      Platform.OS === "web" && typeof window !== "undefined"
        ? `${window.location.origin}/reset-password`
        : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(
      targetEmail,
      redirectTo ? { redirectTo } : undefined,
    );

    if (error) {
      showAlert("Gagal", error.message);
      return;
    }

    showAlert(
      "Terkirim",
      "Tautan reset password telah dikirim. Cek inbox atau folder Spam email Anda.",
    );
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { backgroundColor: colors.bg }]}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={true}
        keyboardShouldPersistTaps="handled"
      >
        {/* Header Brand + Toggle Theme */}
        <View style={styles.brandRow}>
          <View style={styles.brandLeft}>
            <View
              style={[
                styles.logoBox,
                {
                  backgroundColor: isDark ? "#1E293B" : colors.primarySoft,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="checkbox-outline"
                size={22}
                color={isDark ? "#FFFFFF" : colors.primary}
              />
            </View>
            <View>
              <Text style={[styles.brandTitle, { color: colors.text }]}>
                TaskFlow
              </Text>
              <Text style={[styles.brandSubtitle, { color: colors.textMuted }]}>
                Manajemen Tugas Harian
              </Text>
            </View>
          </View>

          <TouchableOpacity
            onPress={toggleTheme}
            style={[
              styles.themeToggleBtn,
              {
                backgroundColor: isDark ? "#1E293B" : colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons
              name={isDark ? "sunny-outline" : "moon-outline"}
              size={20}
              color={colors.text}
            />
          </TouchableOpacity>
        </View>

        {/* Headline */}
        <Text style={[styles.headline, { color: colors.text }]}>
          Atur prioritas dan selesaikan tugas tepat waktu.
        </Text>

        {/* Main Card */}
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Switcher Tab Masuk / Daftar Akun */}
          <View
            style={[
              styles.switcherWrap,
              { backgroundColor: isDark ? "#1E293B" : colors.primarySoft },
            ]}
          >
            <TouchableOpacity
              onPress={() => setMode("login")}
              style={[
                styles.switcherTab,
                mode === "login" && {
                  backgroundColor: isDark ? "#0F172A" : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.switcherText,
                  {
                    color: mode === "login" ? colors.text : colors.textMuted,
                  },
                ]}
              >
                Masuk
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => setMode("register")}
              style={[
                styles.switcherTab,
                mode === "register" && {
                  backgroundColor: isDark ? "#0F172A" : colors.card,
                },
              ]}
            >
              <Text
                style={[
                  styles.switcherText,
                  {
                    color: mode === "register" ? colors.text : colors.textMuted,
                  },
                ]}
              >
                Daftar Akun
              </Text>
            </TouchableOpacity>
          </View>

          {/* Form Header */}
          <View style={styles.formHeader}>
            <Text style={[styles.formTitle, { color: colors.text }]}>
              {mode === "login" ? "Masuk ke Akun" : "Buat Akun Baru"}
            </Text>
            <Text style={[styles.formDesc, { color: colors.textMuted }]}>
              {mode === "login"
                ? "Masukkan email dan password untuk mengakses tugas Anda."
                : "Lengkapi data di bawah untuk mulai mengelola tugas."}
            </Text>
          </View>

          {/* Nama Lengkap (Khusus Daftar Akun) */}
          {mode === "register" ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text }]}>
                Nama Lengkap
              </Text>
              <View
                style={[
                  styles.inputWrap,
                  {
                    backgroundColor: colors.bg,
                    borderColor: colors.inputBorder,
                  },
                ]}
              >
                <Ionicons
                  name="person-outline"
                  size={18}
                  color={colors.textMuted}
                />
                <TextInput
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Nama lengkap Anda"
                  placeholderTextColor={colors.textMuted}
                  style={[styles.input, { color: colors.text }]}
                />
              </View>
            </View>
          ) : null}

          {/* Alamat Email */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              Alamat Email
            </Text>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.bg,
                  borderColor: colors.inputBorder,
                },
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="nama@email.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                style={[styles.input, { color: colors.text }]}
              />
            </View>
          </View>

          {/* Password */}
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.text }]}>
                Password
              </Text>
              {mode === "login" ? (
                <TouchableOpacity onPress={() => void handleForgotPassword()}>
                  <Text
                    style={{
                      color: colors.primary,
                      fontSize: 12,
                      fontWeight: "600",
                    }}
                  >
                    Lupa password?
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View
              style={[
                styles.inputWrap,
                {
                  backgroundColor: colors.bg,
                  borderColor: colors.inputBorder,
                },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={18}
                color={colors.textMuted}
              />
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.textMuted}
                secureTextEntry={!showPassword}
                style={[styles.input, { color: colors.text }]}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
              >
                <Ionicons
                  name={showPassword ? "eye-off-outline" : "eye-outline"}
                  size={18}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            </View>
          </View>

          {/* Tombol Submit */}
          <TouchableOpacity
            onPress={() =>
              mode === "login" ? void handleLogin() : void handleRegister()
            }
            disabled={loading}
            style={[
              styles.submitBtn,
              { backgroundColor: colors.primary },
              loading && { opacity: 0.7 },
            ]}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <>
                <Text style={styles.submitText}>
                  {mode === "login" ? "Masuk" : "Daftar Akun"}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>

          {/* Bagian Demo Cepat (Khusus Mode Login) */}
          {mode === "login" ? (
            <>
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />

              <Text style={[styles.demoLabel, { color: colors.textMuted }]}>
                Masuk Cepat Demo Berdasarkan Peran
              </Text>

              <View style={styles.demoRow}>
                <TouchableOpacity
                  onPress={() => {
                    setEmail("admin@taskflow.ac.id");
                    setPassword("admin123");
                    void handleLogin("admin@taskflow.ac.id", "admin123");
                  }}
                  style={[
                    styles.demoBtnPrimary,
                    { backgroundColor: colors.primary },
                  ]}
                >
                  <Text style={styles.demoBtnPrimaryText}>Demo Admin</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    setEmail("nadia.pratama@lp3i.ac.id");
                    setPassword("tugas123");
                    void handleLogin("nadia.pratama@lp3i.ac.id", "tugas123");
                  }}
                  style={[
                    styles.demoBtnSecondary,
                    {
                      backgroundColor: isDark ? "#1E293B" : colors.bg,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.demoBtnSecondaryText,
                      { color: colors.text },
                    ]}
                  >
                    Demo User
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.credentialsBox}>
                <Text style={[styles.credText, { color: colors.textMuted }]}>
                  Admin: admin@taskflow.ac.id · Sandi: admin123
                </Text>
                <Text style={[styles.credText, { color: colors.textMuted }]}>
                  User: nadia.pratama@lp3i.ac.id · Sandi: tugas123
                </Text>
              </View>
            </>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: {
    padding: 20,
    paddingTop: 36,
    paddingBottom: 48,
    gap: 20,
    maxWidth: 460,
    width: "100%",
    alignSelf: "center",
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brandLeft: { flexDirection: "row", alignItems: "center", gap: 12 },
  logoBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  brandTitle: { fontSize: 18, fontWeight: "800" },
  brandSubtitle: { fontSize: 12, marginTop: 1 },
  themeToggleBtn: {
    width: 42,
    height: 42,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  headline: { fontSize: 22, fontWeight: "800", lineHeight: 30 },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    gap: 16,
  },
  switcherWrap: {
    flexDirection: "row",
    borderRadius: 12,
    padding: 4,
    gap: 4,
  },
  switcherTab: {
    flex: 1,
    height: 38,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  switcherText: { fontSize: 13, fontWeight: "700" },
  formHeader: { gap: 4 },
  formTitle: { fontSize: 20, fontWeight: "800" },
  formDesc: { fontSize: 13, lineHeight: 19 },
  fieldGroup: { gap: 6 },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: { fontSize: 13, fontWeight: "700" },
  inputWrap: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  input: { flex: 1, fontSize: 14, height: "100%" },
  submitBtn: {
    height: 46,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 4,
  },
  submitText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  divider: { height: 1, marginVertical: 2 },
  demoLabel: { fontSize: 12, textAlign: "center", fontWeight: "600" },
  demoRow: { flexDirection: "row", gap: 10 },
  demoBtnPrimary: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  demoBtnPrimaryText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  demoBtnSecondary: {
    flex: 1,
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  demoBtnSecondaryText: { fontSize: 13, fontWeight: "700" },
  credentialsBox: { gap: 4, alignItems: "center", marginTop: 2 },
  credText: { fontSize: 11 },
});
