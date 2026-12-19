import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { TaskflowHeader } from "../components/taskflow-header";
import { supabase } from "../lib/supabase";
import { useTheme } from "../lib/theme";

const TABS = [
  { title: "Home", route: "/(tabs)" as const },
  { title: "Tugas", route: "/(tabs)/tasks" as const },
  { title: "Kalender", route: "/(tabs)/calendar" as const },
  { title: "Kategori", route: "/(tabs)/categories" as const },
  { title: "Profil", route: "/(tabs)/profile" as const },
];

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function SettingsScreen() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const { isDark, setMode, colors } = useTheme();
  const router = useRouter();

  const handleChangePassword = async () => {
    if (newPassword.length < 6) {
      showAlert("Validasi", "Password baru minimal 6 karakter.");
      return;
    }
    if (!currentPassword) {
      showAlert("Validasi", "Masukkan password saat ini.");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user?.email) {
      showAlert("Error", "Sesi pengguna tidak ditemukan.");
      return;
    }

    const { error: signInError } = await supabase.auth.signInWithPassword({
      email: user.email,
      password: currentPassword,
    });
    if (signInError) {
      showAlert("Password Salah", "Password saat ini tidak sesuai.");
      return;
    }

    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      showAlert("Error", error.message);
      return;
    }
    showAlert("Berhasil", "Password berhasil diperbarui.");
    setCurrentPassword("");
    setNewPassword("");
  };

  const handleLogout = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) showAlert("Gagal Logout", error.message);
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <TaskflowHeader title="Pengaturan" />
      <ScrollView contentContainerStyle={styles.content}>
        <TouchableOpacity
          style={[
            styles.profileCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
          onPress={() => router.push("/(tabs)/profile")}
        >
          <View
            style={[
              styles.profileIcon,
              { backgroundColor: colors.primarySoft },
            ]}
          >
            <Ionicons name="person-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.profileCopy}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Profil Pengguna
            </Text>
            <Text style={[styles.cardDescription, { color: colors.textMuted }]}>
              Lihat email, ubah nama, dan foto profil
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
        </TouchableOpacity>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Tema Aplikasi
          </Text>
          <Text
            style={[
              styles.cardDescription,
              { color: colors.textMuted, marginTop: 4 },
            ]}
          >
            Pilih antarmuka Putih–Biru atau Mode Gelap.
          </Text>
          <View style={styles.themeRow}>
            <TouchableOpacity
              style={[
                styles.themeButton,
                {
                  backgroundColor: isDark ? colors.card : colors.primarySoft,
                  borderColor: isDark ? colors.inputBorder : colors.primary,
                },
              ]}
              onPress={() => setMode("light")}
            >
              <Text
                style={{
                  color: isDark ? colors.text : colors.primary,
                  fontWeight: "700",
                }}
              >
                Putih–Biru
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.themeButton,
                {
                  backgroundColor: isDark ? colors.primarySoft : colors.card,
                  borderColor: isDark ? colors.primary : colors.inputBorder,
                },
              ]}
              onPress={() => setMode("dark")}
            >
              <Text
                style={{
                  color: isDark ? colors.primary : colors.text,
                  fontWeight: "700",
                }}
              >
                Mode Gelap
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.cardTitle, { color: colors.text }]}>
            Keamanan & Password
          </Text>
          <Text style={[styles.label, { color: colors.text }]}>
            Password Saat Ini
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.bg,
                borderColor: colors.inputBorder,
                color: colors.text,
              },
            ]}
            value={currentPassword}
            onChangeText={setCurrentPassword}
            secureTextEntry
            placeholder="Masukkan password saat ini"
            placeholderTextColor={colors.textMuted}
          />
          <Text style={[styles.label, { color: colors.text }]}>
            Password Baru
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.bg,
                borderColor: colors.inputBorder,
                color: colors.text,
              },
            ]}
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            placeholder="Minimal 6 karakter"
            placeholderTextColor={colors.textMuted}
          />
          <TouchableOpacity
            style={[styles.updateButton, { backgroundColor: colors.primary }]}
            onPress={handleChangePassword}
          >
            <Text style={styles.primaryButtonText}>Perbarui Password</Text>
          </TouchableOpacity>
        </View>

        <View
          style={[
            styles.sessionCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <View style={{ flex: 1 }}>
            <Text style={[styles.cardTitle, { color: colors.text }]}>
              Sesi Akun
            </Text>
            <Text
              style={[
                styles.cardDescription,
                { color: colors.textMuted, marginTop: 4 },
              ]}
            >
              Keluar ke halaman Login & Register
            </Text>
          </View>
          <TouchableOpacity style={styles.logoutButton} onPress={handleLogout}>
            <Text style={styles.primaryButtonText}>Logout</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomNav,
          { backgroundColor: colors.tabBg, borderTopColor: colors.border },
        ]}
      >
        {TABS.map((tab) => {
          const active = tab.title === "Profil";
          return (
            <TouchableOpacity
              key={tab.title}
              style={[
                styles.tabItem,
                active && { backgroundColor: colors.primarySoft },
              ]}
              onPress={() => router.replace(tab.route)}
            >
              <Ionicons
                name="square-outline"
                size={22}
                color={active ? colors.primary : colors.textMuted}
              />
              <Text
                style={[
                  styles.tabLabel,
                  { color: active ? colors.primary : colors.textMuted },
                ]}
              >
                {tab.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 20, gap: 12 },
  profileCard: {
    minHeight: 68,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  profileIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  profileCopy: { flex: 1 },
  card: { padding: 16, borderRadius: 16, borderWidth: 1 },
  cardTitle: { fontSize: 14, fontWeight: "700" },
  cardDescription: { fontSize: 11 },
  themeRow: { flexDirection: "row", gap: 10, marginTop: 12 },
  themeButton: {
    flex: 1,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1.5,
  },
  label: { fontSize: 12, fontWeight: "600", marginTop: 14, marginBottom: 6 },
  input: {
    height: 42,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 12,
  },
  updateButton: {
    alignSelf: "flex-end",
    minHeight: 42,
    justifyContent: "center",
    paddingHorizontal: 16,
    borderRadius: 10,
    marginTop: 12,
  },
  primaryButtonText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  sessionCard: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  logoutButton: {
    minWidth: 88,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 8,
  },
  bottomNav: {
    height: 68,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    borderTopWidth: 1,
    paddingHorizontal: 8,
  },
  tabItem: {
    width: "19%",
    height: 54,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  tabLabel: { fontSize: 10, fontWeight: "700", marginTop: 2 },
});
