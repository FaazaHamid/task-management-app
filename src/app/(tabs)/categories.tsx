import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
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
import { CATEGORY_COLORS } from "../../constants/theme";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const showMsg = (title: string, msg: string) => {
  if (Platform.OS === "web") window.alert(`${title}: ${msg}`);
  else Alert.alert(title, msg);
};

export default function CategoriesScreen() {
  const { colors } = useTheme();
  const [isAdmin, setIsAdmin] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [name, setName] = useState("");
  const [selectedHex, setSelectedHex] = useState(CATEGORY_COLORS[0].hex);
  const [editingId, setEditingId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      setUserId(user.id);
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      setIsAdmin(prof?.role === "admin");
    }
    const { data: cats } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true });
    if (cats) setCategories(cats);
    const { data: tsk } = await supabase
      .from("tasks")
      .select("id, category_id");
    if (tsk) setTasks(tsk);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const handleSave = async () => {
    if (!name.trim() || !userId) return;
    if (editingId) {
      const { error } = await supabase
        .from("categories")
        .update({ name: name.trim(), color: selectedHex })
        .eq("id", editingId);
      if (error) return showMsg("Gagal", error.message);
      setEditingId(null);
    } else {
      const { error } = await supabase
        .from("categories")
        .insert({ user_id: userId, name: name.trim(), color: selectedHex });
      if (error) return showMsg("Gagal", error.message);
    }
    setName("");
    setSelectedHex(CATEGORY_COLORS[0].hex);
    void loadData();
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("categories").delete().eq("id", id);
    if (error) return showMsg("Gagal Hapus", error.message);
    void loadData();
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      {!isAdmin ? (
        <View
          style={[
            styles.noticeCard,
            { backgroundColor: colors.primarySoft, borderColor: colors.border },
          ]}
        >
          <Ionicons
            name="lock-closed-outline"
            size={20}
            color={colors.primary}
          />
          <View style={{ flex: 1 }}>
            <Text
              style={{ color: colors.primary, fontSize: 13, fontWeight: "700" }}
            >
              Kategori Dikelola Admin
            </Text>
            <Text style={{ color: colors.text, fontSize: 12, marginTop: 2 }}>
              Akun User hanya dapat melihat kategori yang telah ditetapkan
              Admin.
            </Text>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.formCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.heading, { color: colors.text }]}>
            {editingId ? "Edit Kategori" : "Tambah Kategori Baru"}
          </Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Nama kategori..."
            placeholderTextColor={colors.textMuted}
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: colors.inputBorder,
                backgroundColor: colors.bg,
              },
            ]}
          />
          <View style={styles.colorRow}>
            {CATEGORY_COLORS.map((c) => (
              <TouchableOpacity
                key={c.hex}
                onPress={() => setSelectedHex(c.hex)}
                style={[
                  styles.colorDot,
                  { backgroundColor: c.hex },
                  selectedHex === c.hex && styles.colorDotActive,
                ]}
              />
            ))}
          </View>
          <View style={styles.btnRow}>
            <TouchableOpacity
              onPress={handleSave}
              style={[styles.primaryBtn, { backgroundColor: colors.primary }]}
            >
              <Text style={styles.primaryBtnText}>
                {editingId ? "Simpan Perubahan" : "Tambah Kategori"}
              </Text>
            </TouchableOpacity>
            {editingId ? (
              <TouchableOpacity
                onPress={() => {
                  setEditingId(null);
                  setName("");
                }}
                style={[styles.cancelBtn, { borderColor: colors.border }]}
              >
                <Text style={{ color: colors.textMuted, fontWeight: "700" }}>
                  Batal
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      )}

      {categories.map((cat) => {
        const count = tasks.filter((t) => t.category_id === cat.id).length;
        return (
          <View
            key={cat.id}
            style={[
              styles.catCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={[styles.swatch, { backgroundColor: cat.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.catName, { color: colors.text }]}>
                {cat.name}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {count} tugas terkait
              </Text>
            </View>
            {isAdmin ? (
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  onPress={() => {
                    setEditingId(cat.id);
                    setName(cat.name);
                    setSelectedHex(cat.color);
                  }}
                  style={[styles.actionIcon, { borderColor: colors.border }]}
                >
                  <Ionicons
                    name="create-outline"
                    size={16}
                    color={colors.primary}
                  />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => handleDelete(cat.id)}
                  style={[styles.actionIcon, { borderColor: colors.border }]}
                >
                  <Ionicons
                    name="trash-outline"
                    size={16}
                    color={colors.danger}
                  />
                </TouchableOpacity>
              </View>
            ) : null}
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 12, paddingBottom: 32 },
  noticeCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  formCard: { borderRadius: 18, borderWidth: 1, padding: 16, gap: 12 },
  heading: { fontSize: 16, fontWeight: "700" },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  colorRow: { flexDirection: "row", gap: 10 },
  colorDot: { width: 30, height: 30, borderRadius: 99 },
  colorDotActive: { borderWidth: 3, borderColor: "#FFFFFF" },
  btnRow: { flexDirection: "row", gap: 10 },
  primaryBtn: {
    flex: 1,
    height: 44,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  primaryBtnText: { color: "#FFFFFF", fontSize: 13, fontWeight: "700" },
  cancelBtn: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  catCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  swatch: { width: 14, height: 36, borderRadius: 6 },
  catName: { fontSize: 15, fontWeight: "700" },
  actionsRow: { flexDirection: "row", gap: 8 },
  actionIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
