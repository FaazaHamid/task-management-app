import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const PRIORITIES = ["Low", "Medium", "High"] as const;

const showAlert = (title: string, message: string, onOk?: () => void) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    onOk?.();
  } else {
    Alert.alert(title, message, [{ text: "OK", onPress: onOk }]);
  }
};

export default function UploadAdminTaskScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(d.getDate()).padStart(2, "0")}`;
  });
  const [priority, setPriority] =
    useState<(typeof PRIORITIES)[number]>("Medium");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [assignedUserId, setAssignedUserId] = useState<string | null>(null);

  const [categories, setCategories] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [selectedFile, setSelectedFile] = useState<any>(null);

  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadOptions = useCallback(async () => {
    const { data: catData } = await supabase
      .from("categories")
      .select("*")
      .order("name", { ascending: true });

    if (catData && catData.length > 0) {
      setCategories(catData);
      setCategoryId((prev) => prev || catData[0].id);
    }

    // Hanya tampilkan anggota dengan role = 'user'
    const { data: profList } = await supabase
      .from("profiles")
      .select("id, full_name, email, role")
      .eq("role", "user")
      .order("full_name", { ascending: true });

    if (profList && profList.length > 0) {
      setMembers(profList);
      setAssignedUserId((prev) => prev || profList[0].id);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadOptions();
    }, [loadOptions]),
  );

  const selectedCategoryName = useMemo(() => {
    return (
      categories.find((c) => c.id === categoryId)?.name || "Pilih Kategori"
    );
  }, [categories, categoryId]);

  const selectedMemberLabel = useMemo(() => {
    const found = members.find((m) => m.id === assignedUserId);
    if (!found) return "Pilih Anggota";
    const name = found.full_name || found.email?.split("@")[0] || "Anggota";
    return found.email ? `${name} (${found.email})` : name;
  }, [members, assignedUserId]);

  const handlePickFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      setSelectedFile(result.assets[0]);
    } catch (err: any) {
      showAlert("Error", err?.message || "Gagal memilih file.");
    }
  };

  const handleSendTask = async () => {
    if (!title.trim()) {
      showAlert("Validasi", "Judul tugas wajib diisi.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate.trim())) {
      showAlert("Validasi", "Format deadline harus YYYY-MM-DD.");
      return;
    }
    if (!assignedUserId) {
      showAlert("Validasi", "Pilih anggota penerima tugas.");
      return;
    }
    if (!selectedFile) {
      showAlert("Validasi", "Lampirkan file tugas terlebih dahulu.");
      return;
    }

    setUploading(true);
    try {
      const safeName = (selectedFile.name || `tugas-${Date.now()}`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_",
      );
      const filePath = `admin-tasks/${Date.now()}_${safeName}`;
      const response = await fetch(selectedFile.uri);
      const blob = await response.blob();

      const { error: uploadErr } = await supabase.storage
        .from("task-proofs")
        .upload(filePath, blob, {
          contentType: selectedFile.mimeType || "application/octet-stream",
          upsert: true,
        });

      if (uploadErr) {
        setUploading(false);
        showAlert("Gagal Upload File", uploadErr.message);
        return;
      }

      const { data: pubData } = supabase.storage
        .from("task-proofs")
        .getPublicUrl(filePath);

      const { error: insertErr } = await supabase.from("tasks").insert({
        title: title.trim(),
        description: description.trim(),
        due_date: dueDate.trim(),
        priority,
        status: "Todo",
        category_id: categoryId,
        user_id: assignedUserId,
        proof_url: pubData.publicUrl,
        proof_name: selectedFile.name || safeName,
      });

      setUploading(false);

      if (insertErr) {
        showAlert("Gagal Mengirim Tugas", insertErr.message);
        return;
      }

      showAlert(
        "Berhasil",
        "Tugas berbentuk file berhasil dikirim ke anggota.",
        () => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace("/(tabs)/tasks");
          }
        },
      );
    } catch (err: any) {
      setUploading(false);
      showAlert("Error", err?.message || "Gagal mengirim tugas.");
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={[styles.badgeText, { color: colors.primary }]}>
          KIRIM TUGAS BERBENTUK FILE (ADMIN)
        </Text>

        {/* Judul */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>
            Judul Tugas *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Contoh: Modul Tugas Pertemuan 12"
            placeholderTextColor={colors.textMuted}
            value={title}
            onChangeText={setTitle}
          />
        </View>

        {/* Deskripsi */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>
            Instruksi / Deskripsi
          </Text>
          <TextInput
            style={[
              styles.textArea,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="Tambahkan catatan pengerjaan..."
            placeholderTextColor={colors.textMuted}
            value={description}
            onChangeText={setDescription}
            multiline
            textAlignVertical="top"
          />
        </View>

        {/* Penerima (role = user) */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>
            Kirim Ke Anggota *
          </Text>
          <TouchableOpacity
            style={[
              styles.selectBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => setShowMemberModal(true)}
          >
            <Text
              numberOfLines={1}
              style={{ flex: 1, color: colors.text, fontSize: 14 }}
            >
              {selectedMemberLabel}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Kategori */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Kategori *</Text>
          <TouchableOpacity
            style={[
              styles.selectBox,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={() => setShowCategoryModal(true)}
          >
            <Text
              numberOfLines={1}
              style={{ flex: 1, color: colors.text, fontSize: 14 }}
            >
              {selectedCategoryName}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>

        {/* Deadline */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>
            Deadline (YYYY-MM-DD) *
          </Text>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            placeholder="2026-12-25"
            placeholderTextColor={colors.textMuted}
            value={dueDate}
            onChangeText={setDueDate}
          />
        </View>

        {/* Prioritas */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>Prioritas</Text>
          <View
            style={[
              styles.segmentTrack,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            {PRIORITIES.map((p) => {
              const active = priority === p;
              return (
                <TouchableOpacity
                  key={p}
                  style={[
                    styles.segmentBtn,
                    active && { backgroundColor: colors.bg },
                  ]}
                  onPress={() => setPriority(p)}
                >
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: active ? "700" : "500",
                      color: active ? colors.text : colors.textMuted,
                    }}
                  >
                    {p}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Upload File Tugas */}
        <View style={styles.field}>
          <Text style={[styles.label, { color: colors.text }]}>
            Lampiran File Tugas *
          </Text>
          <TouchableOpacity
            style={[
              styles.uploadBox,
              { backgroundColor: colors.card, borderColor: colors.primary },
            ]}
            onPress={() => void handlePickFile()}
          >
            <Ionicons
              name="document-attach-outline"
              size={24}
              color={colors.primary}
            />
            <Text
              numberOfLines={1}
              style={{
                flex: 1,
                color: selectedFile ? colors.text : colors.textMuted,
                fontWeight: selectedFile ? "600" : "400",
                fontSize: 13,
              }}
            >
              {selectedFile
                ? selectedFile.name
                : "Pilih file tugas (PDF, DOCX, XLSX, ZIP, Gambar)..."}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[
            styles.submitBtn,
            { backgroundColor: colors.primary, opacity: uploading ? 0.7 : 1 },
          ]}
          onPress={() => void handleSendTask()}
          disabled={uploading}
        >
          {uploading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Kirim Tugas ke Anggota</Text>
          )}
        </TouchableOpacity>
      </ScrollView>

      {/* Modal Kategori */}
      <Modal
        visible={showCategoryModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowCategoryModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowCategoryModal(false)}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Pilih Kategori
            </Text>
            {categories.map((cat) => (
              <TouchableOpacity
                key={cat.id}
                style={[
                  styles.modalItem,
                  cat.id === categoryId && { backgroundColor: colors.primary },
                ]}
                onPress={() => {
                  setCategoryId(cat.id);
                  setShowCategoryModal(false);
                }}
              >
                <Text
                  style={{
                    color: cat.id === categoryId ? "#FFFFFF" : colors.text,
                    fontWeight: cat.id === categoryId ? "700" : "500",
                  }}
                >
                  {cat.name}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </Pressable>
      </Modal>

      {/* Modal Anggota */}
      <Modal
        visible={showMemberModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowMemberModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowMemberModal(false)}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Pilih Anggota (User)
            </Text>
            <ScrollView style={{ maxHeight: 240 }}>
              {members.map((m) => {
                const selected = m.id === assignedUserId;
                const name = m.full_name || m.email?.split("@")[0] || "Anggota";
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.modalItem,
                      selected && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => {
                      setAssignedUserId(m.id);
                      setShowMemberModal(false);
                    }}
                  >
                    <Text
                      numberOfLines={1}
                      style={{
                        color: selected ? "#FFFFFF" : colors.text,
                        fontWeight: selected ? "700" : "500",
                      }}
                    >
                      {m.email ? `${name} (${m.email})` : name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 18, gap: 15, paddingBottom: 48 },
  badgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  field: { gap: 8 },
  label: { fontSize: 13, fontWeight: "700" },
  input: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 14,
  },
  textArea: {
    minHeight: 88,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 14,
  },
  selectBox: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  segmentTrack: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  segmentBtn: {
    flex: 1,
    height: 36,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  uploadBox: {
    height: 54,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  submitBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalSheet: {
    width: "100%",
    maxWidth: 320,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  modalTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  modalItem: { paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10 },
});
