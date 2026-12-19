import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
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

export default function RegisterScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<"user" | "admin">("user");
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const handleRegister = async () => {
    setErrorMsg("");
    setSuccessMsg("");

    if (!fullName || !email || !password || !confirmPassword) {
      setErrorMsg("Semua kolom wajib diisi.");
      return;
    }
    if (password.length < 6) {
      setErrorMsg("Password minimal 6 karakter.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Konfirmasi password tidak cocok.");
      return;
    }

    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: fullName.trim(),
          role,
        },
      },
    });
    setLoading(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    // Pastikan kolom role tersimpan di profiles jika session langsung aktif
    if (data.user) {
      await supabase
        .from("profiles")
        .update({ role, full_name: fullName.trim() })
        .eq("id", data.user.id);
    }

    if (data.session) {
      setSuccessMsg("Akun berhasil dibuat! Mengalihkan...");
      router.replace("/(tabs)");
    } else {
      setSuccessMsg("Akun berhasil dibuat! Silakan masuk.");
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
      >
        {/* Headline */}
        <Text style={styles.headline}>
          Atur prioritas dan selesaikan{"\n"}tugas tepat waktu.
        </Text>

        {/* Card */}
        <View style={styles.card}>
          {/* Tab Switcher */}
          <View style={styles.tabSwitch}>
            <TouchableOpacity
              style={styles.tabItem}
              onPress={() => router.replace("/(auth)/login")}
            >
              <Text style={styles.tabText}>Masuk</Text>
            </TouchableOpacity>
            <View style={[styles.tabItem, styles.tabActive]}>
              <Text style={[styles.tabText, styles.tabTextActive]}>
                Daftar Akun
              </Text>
            </View>
          </View>

          <Text style={styles.cardTitle}>Buat Akun Baru</Text>
          <Text style={styles.cardSub}>
            Lengkapi data diri untuk mulai mengatur jadwal tugas.
          </Text>

          {/* Nama Lengkap */}
          <Text style={styles.label}>Nama Lengkap</Text>
          <View style={styles.inputWrap}>
            <Ionicons
              name="person-outline"
              size={18}
              color="#94a3b8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Contoh: Faaza Hamid Hutasoit"
              placeholderTextColor="#64748b"
              value={fullName}
              onChangeText={setFullName}
            />
          </View>

          {/* Alamat Email */}
          <Text style={styles.label}>Alamat Email</Text>
          <View style={styles.inputWrap}>
            <Ionicons
              name="mail-outline"
              size={18}
              color="#94a3b8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="nama@email.com"
              placeholderTextColor="#64748b"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              keyboardType="email-address"
            />
          </View>

          {/* Password */}
          <Text style={styles.label}>Password</Text>
          <View style={styles.inputWrap}>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color="#94a3b8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Minimal 6 karakter"
              placeholderTextColor="#64748b"
              value={password}
              onChangeText={setPassword}
              secureTextEntry={!showPass}
            />
            <TouchableOpacity onPress={() => setShowPass(!showPass)}>
              <Ionicons
                name={showPass ? "eye-off-outline" : "eye-outline"}
                size={18}
                color="#94a3b8"
              />
            </TouchableOpacity>
          </View>

          {/* Konfirmasi Password */}
          <Text style={styles.label}>Konfirmasi Password</Text>
          <View style={styles.inputWrap}>
            <Ionicons
              name="lock-closed-outline"
              size={18}
              color="#94a3b8"
              style={styles.inputIcon}
            />
            <TextInput
              style={styles.input}
              placeholder="Ulangi password"
              placeholderTextColor="#64748b"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry={!showPass}
            />
          </View>

          {/* Peran Akun */}
          <Text style={styles.label}>Peran Akun</Text>
          <View style={styles.roleSwitch}>
            <TouchableOpacity
              style={[styles.roleItem, role === "user" && styles.roleActive]}
              onPress={() => setRole("user")}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "user" && styles.roleTextActive,
                ]}
              >
                User (Anggota)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.roleItem, role === "admin" && styles.roleActive]}
              onPress={() => setRole("admin")}
            >
              <Text
                style={[
                  styles.roleText,
                  role === "admin" && styles.roleTextActive,
                ]}
              >
                Admin
              </Text>
            </TouchableOpacity>
          </View>

          {errorMsg ? <Text style={styles.errorText}>{errorMsg}</Text> : null}
          {successMsg ? (
            <Text style={styles.successText}>{successMsg}</Text>
          ) : null}

          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text style={styles.primaryBtnText}>
              {loading ? "Mendaftar..." : "Daftar Sekarang  →"}
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#0b1120" },
  scroll: { padding: 20, paddingTop: 42, paddingBottom: 40 },
  headline: {
    color: "#f8fafc",
    fontSize: 22,
    fontWeight: "bold",
    lineHeight: 30,
    marginBottom: 22,
  },
  card: {
    backgroundColor: "#131c31",
    borderRadius: 18,
    padding: 20,
    borderWidth: 1,
    borderColor: "#1e293b",
  },
  tabSwitch: {
    flexDirection: "row",
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 4,
    marginBottom: 20,
  },
  tabItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: "center",
  },
  tabActive: { backgroundColor: "#0b1120" },
  tabText: { color: "#94a3b8", fontSize: 14, fontWeight: "600" },
  tabTextActive: { color: "#f8fafc" },
  cardTitle: {
    color: "#f8fafc",
    fontSize: 22,
    fontWeight: "bold",
    marginBottom: 6,
  },
  cardSub: { color: "#94a3b8", fontSize: 13, lineHeight: 19, marginBottom: 20 },
  label: { color: "#e2e8f0", fontSize: 13, fontWeight: "600", marginBottom: 8 },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#0b1120",
    borderWidth: 1,
    borderColor: "#1e293b",
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 14,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, color: "#f8fafc", paddingVertical: 13, fontSize: 14 },
  roleSwitch: {
    flexDirection: "row",
    backgroundColor: "#1e293b",
    borderRadius: 12,
    padding: 4,
    marginBottom: 18,
  },
  roleItem: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: "center",
  },
  roleActive: { backgroundColor: "#0b1120" },
  roleText: { color: "#94a3b8", fontSize: 13, fontWeight: "600" },
  roleTextActive: { color: "#f8fafc" },
  errorText: {
    color: "#ef4444",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
    fontWeight: "600",
  },
  successText: {
    color: "#10b981",
    fontSize: 13,
    textAlign: "center",
    marginBottom: 12,
    fontWeight: "600",
  },
  primaryBtn: {
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
    marginTop: 4,
  },
  primaryBtnText: { color: "#fff", fontSize: 15, fontWeight: "bold" },
});
