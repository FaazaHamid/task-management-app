import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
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

export default function ProfileScreen() {
  const { colors, isDark, toggleTheme } = useTheme();
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("user");
  const [name, setName] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);
  const [stats, setStats] = useState({ total: 0, done: 0, active: 0 });

  // State Keamanan & Password
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [updatingPassword, setUpdatingPassword] = useState(false);

  const loadData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;
    setUserId(user.id);
    setEmail(user.email || "");

    const { data: prof } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    setName(prof?.full_name || user.email?.split("@")[0] || "User");
    setRole(prof?.role || "user");

    const { data: tasks } = await supabase.from("tasks").select("status");
    if (tasks) {
      const done = tasks.filter((t) => t.status === "Done").length;
      setStats({ total: tasks.length, done, active: tasks.length - done });
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const handleSaveName = async () => {
    if (!userId || !name.trim()) return;
    const { error } = await supabase
      .from("profiles")
      .update({ full_name: name.trim() })
      .eq("id", userId);
    if (error) {
      showAlert("Gagal", error.message);
      return;
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  const handleUpdatePassword = async () => {
    if (!currentPassword || !newPassword || !confirmPassword) {
      showAlert("Perhatian", "Harap lengkapi semua kolom password.");
      return;
    }
    if (newPassword.length < 6) {
      showAlert("Perhatian", "Password baru minimal 6 karakter.");
      return;
    }
    if (newPassword !== confirmPassword) {
      showAlert("Perhatian", "Konfirmasi password baru tidak cocok.");
      return;
    }

    setUpdatingPassword(true);

    // 1. Verifikasi password saat ini
    const { error: signInError } = await supabase.auth.signInWithPassword({
      email,
      password: currentPassword,
    });

    if (signInError) {
      setUpdatingPassword(false);
      showAlert("Gagal", "Password saat ini salah.");
      return;
    }

    // 2. Perbarui password di Supabase Auth
    const { error: updateError } = await supabase.auth.updateUser({
      password: newPassword,
    });

    setUpdatingPassword(false);

    if (updateError) {
      showAlert("Gagal Memperbarui", updateError.message);
      return;
    }

    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    showAlert("Berhasil", "Password akun Anda berhasil diperbarui.");
  };

  const handleSelectTheme = (targetDark: boolean) => {
    if (targetDark !== isDark) {
      toggleTheme();
    }
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/(auth)/login");
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={true}
    >
      {/* Kartu Profil */}
      <View
        style={[
          styles.profileCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View
          style={[styles.avatarFallback, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.avatarInitial}>
            {(name || "U").slice(0, 2).toUpperCase()}
          </Text>
        </View>
        <Text style={[styles.nameTitle, { color: colors.text }]}>{name}</Text>
        <Text style={{ color: colors.textMuted, fontSize: 13 }}>{email}</Text>
        <View
          style={[styles.rolePill, { backgroundColor: colors.primarySoft }]}
        >
          <Text
            style={{ color: colors.primary, fontSize: 11, fontWeight: "800" }}
          >
            {role === "admin" ? "ADMIN / KETUA TIM" : "ANGGOTA / USER"}
          </Text>
        </View>
      </View>

      {/* Statistik Ringkas */}
      <View style={styles.statsRow}>
        {[
          { label: "Total", val: stats.total, color: colors.primary },
          { label: "Selesai", val: stats.done, color: colors.success },
          { label: "Aktif", val: stats.active, color: colors.warning },
        ].map((st) => (
          <View
            key={st.label}
            style={[
              styles.statCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.statValue, { color: st.color }]}>
              {st.val}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              {st.label}
            </Text>
          </View>
        ))}
      </View>

      {/* Ubah Nama Tampilan */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          Ubah Nama Tampilan
        </Text>
        <TextInput
          value={name}
          onChangeText={setName}
          style={[
            styles.input,
            {
              color: colors.text,
              borderColor: colors.inputBorder,
              backgroundColor: colors.bg,
            },
          ]}
        />
        <TouchableOpacity
          onPress={handleSaveName}
          style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
        >
          <Text style={styles.primaryBtnText}>
            {savedNotice ? "Tersimpan!" : "Simpan Nama"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Toggle Tema: Putih-Biru & Mode Gelap */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.sectionHeading, { color: colors.text }]}>
          Tampilan Tema
        </Text>
        <View style={styles.themeRow}>
          <TouchableOpacity
            onPress={() => handleSelectTheme(false)}
            style={[
              styles.themeBtn,
              {
                borderColor: !isDark ? colors.primary : colors.border,
                backgroundColor: !isDark ? colors.primarySoft : colors.bg,
              },
            ]}
          >
            <Ionicons
              name="sunny-outline"
              size={18}
              color={!isDark ? colors.primary : colors.textMuted}
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: !isDark ? colors.primary : colors.text,
              }}
            >
              Putih-Biru
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => handleSelectTheme(true)}
            style={[
              styles.themeBtn,
              {
                borderColor: isDark ? colors.primary : colors.border,
                backgroundColor: isDark ? colors.primarySoft : colors.bg,
              },
            ]}
          >
            <Ionicons
              name="moon-outline"
              size={18}
              color={isDark ? colors.primary : colors.textMuted}
            />
            <Text
              style={{
                fontSize: 13,
                fontWeight: "700",
                color: isDark ? colors.primary : colors.text,
              }}
            >
              Mode Gelap
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Kartu Keamanan & Password */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Ionicons name="key-outline" size={20} color={colors.primary} />
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionHeading, { color: colors.text }]}>
              Keamanan & Password
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              Perbarui kata sandi akun Anda secara berkala.
            </Text>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            Password Saat Ini
          </Text>
          <TextInput
            value={currentPassword}
            onChangeText={setCurrentPassword}
            placeholder="Masukkan password saat ini"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.inputBorder,
                backgroundColor: colors.bg,
              },
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            Password Baru
          </Text>
          <TextInput
            value={newPassword}
            onChangeText={setNewPassword}
            placeholder="Minimal 6 karakter"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.inputBorder,
                backgroundColor: colors.bg,
              },
            ]}
          />
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.text }]}>
            Konfirmasi Password Baru
          </Text>
          <TextInput
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            placeholder="Ulangi password baru"
            placeholderTextColor={colors.textMuted}
            secureTextEntry
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.inputBorder,
                backgroundColor: colors.bg,
              },
            ]}
          />
        </View>

        <TouchableOpacity
          onPress={() => void handleUpdatePassword()}
          disabled={updatingPassword}
          style={[
            styles.updatePassBtn,
            { backgroundColor: colors.primary },
            updatingPassword && { opacity: 0.7 },
          ]}
        >
          {updatingPassword ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryBtnText}>Perbarui Password</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* Kartu Informasi Aplikasi */}
      <View
        style={[
          styles.sectionCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.cardHeaderRow}>
          <Ionicons
            name="information-circle-outline"
            size={20}
            color={colors.textMuted}
          />
          <View style={{ flex: 1 }}>
            <Text style={[styles.sectionHeading, { color: colors.text }]}>
              Informasi Aplikasi
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>
              TaskFlow v1.0.0 · Terintegrasi Supabase
            </Text>
          </View>
        </View>
      </View>

      {/* Logout */}
      <TouchableOpacity
        onPress={handleLogout}
        style={[
          styles.menuBtn,
          { backgroundColor: colors.dangerSoft, borderColor: colors.border },
        ]}
      >
        <Ionicons name="log-out-outline" size={20} color={colors.danger} />
        <Text style={[styles.menuBtnText, { color: colors.danger }]}>
          Keluar dari Akun
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, paddingTop: 20, gap: 14, paddingBottom: 120 },
  profileCard: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  avatarFallback: {
    width: 84,
    height: 84,
    borderRadius: 99,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  avatarInitial: { color: "#FFFFFF", fontSize: 26, fontWeight: "800" },
  nameTitle: { fontSize: 19, fontWeight: "800" },
  rolePill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
    marginTop: 4,
  },
  statsRow: { flexDirection: "row", gap: 10 },
  statCard: {
    flex: 1,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    alignItems: "center",
    gap: 4,
  },
  statValue: { fontSize: 22, fontWeight: "800" },
  sectionCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  cardHeaderRow: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
  sectionHeading: { fontSize: 15, fontWeight: "700" },
  themeRow: { flexDirection: "row", gap: 10 },
  themeBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    borderWidth: 1.5,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 12, fontWeight: "700" },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  primaryBtn: {
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  updatePassBtn: {
    height: 44,
    borderRadius: 12,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "flex-end",
    marginTop: 4,
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  menuBtn: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  menuBtnText: { flex: 1, fontSize: 14, fontWeight: "700" },
});
