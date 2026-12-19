import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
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
import { TaskflowHeader } from "../../components/taskflow-header";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const PRIORITIES = ["Low", "Medium", "High"] as const;
const STATUSES = ["Todo", "In Progress", "Done"] as const;

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function TaskFormScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const taskId = Array.isArray(id) ? id[0] : id;
  const isEdit = Boolean(taskId);

  const router = useRouter();
  const { colors } = useTheme();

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
  const [status, setStatus] = useState<(typeof STATUSES)[number]>("Todo");
  const [categoryId, setCategoryId] = useState<string | null>(null);
  const [categories, setCategories] = useState<any[]>([]);

  // File Soal / Perintah Tugas
  const [taskFileUrl, setTaskFileUrl] = useState("");
  const [taskFileName, setTaskFileName] = useState("");
  const [uploadingFile, setUploadingFile] = useState(false);

  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadInitial = async () => {
      setLoading(true);
      const { data: cats } = await supabase
        .from("categories")
        .select("*")
        .order("name", { ascending: true });
      if (cats) setCategories(cats);

      if (taskId) {
        const { data: task } = await supabase
          .from("tasks")
          .select("*")
          .eq("id", taskId)
          .maybeSingle();
        if (task) {
          setTitle(task.title || "");
          setDescription(task.description || "");
          setDueDate(task.due_date || "");
          setPriority((task.priority as any) || "Medium");
          setStatus((task.status as any) || "Todo");
          setCategoryId(task.category_id || null);
          setTaskFileUrl(task.task_file_url || "");
          setTaskFileName(task.task_file_name || "");
        }
      }
      setLoading(false);
    };
    void loadInitial();
  }, [taskId]);

  const handlePickTaskFile = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const file = result.assets[0];
      setUploadingFile(true);

      const safeFileName = (file.name || `soal-${Date.now()}`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_",
      );
      const filePath = `soal/${Date.now()}_${safeFileName}`;
      const response = await fetch(file.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("task-proofs")
        .upload(filePath, blob, {
          contentType: file.mimeType || "application/octet-stream",
          upsert: true,
        });

      if (uploadError) {
        setUploadingFile(false);
        showAlert("Gagal Unggah Soal", uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("task-proofs")
        .getPublicUrl(filePath);

      setTaskFileUrl(publicUrlData.publicUrl);
      setTaskFileName(file.name || safeFileName);
      setUploadingFile(false);
    } catch (err: any) {
      setUploadingFile(false);
      showAlert("Error", err?.message || "Gagal mengunggah file soal.");
    }
  };

  const handleSave = async () => {
    if (!title.trim()) {
      showAlert("Perhatian", "Judul tugas wajib diisi.");
      return;
    }
    if (!dueDate.trim()) {
      showAlert("Perhatian", "Deadline (YYYY-MM-DD) wajib diisi.");
      return;
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      showAlert("Gagal", "Sesi login tidak ditemukan.");
      return;
    }

    setSaving(true);
    const payload = {
      title: title.trim(),
      description: description.trim() || null,
      due_date: dueDate.trim(),
      priority,
      status,
      category_id: categoryId,
      task_file_url: taskFileUrl || null,
      task_file_name: taskFileName || null,
    };

    const { error } = isEdit
      ? await supabase.from("tasks").update(payload).eq("id", taskId)
      : await supabase.from("tasks").insert({ ...payload, user_id: user.id });

    setSaving(false);

    if (error) {
      showAlert("Gagal Menyimpan", error.message);
      return;
    }

    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)/tasks");
    }
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <TaskflowHeader
          title={isEdit ? "Edit Tugas" : "Tambah Tugas"}
          addTask={false}
        />
        <Text style={{ padding: 24, color: colors.textMuted }}>Memuat...</Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <TaskflowHeader
        title={isEdit ? "Edit Tugas" : "Tambah Tugas"}
        addTask={false}
      />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={true}
      >
        <TouchableOpacity
          onPress={() =>
            router.canGoBack() ? router.back() : router.replace("/(tabs)/tasks")
          }
          style={[
            styles.backBtn,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Ionicons name="arrow-back" size={16} color={colors.text} />
          <Text style={{ color: colors.text, fontSize: 12, fontWeight: "700" }}>
            Kembali
          </Text>
        </TouchableOpacity>

        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Judul */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              Judul Tugas
            </Text>
            <TextInput
              value={title}
              onChangeText={setTitle}
              placeholder="Contoh: Finalisasi UAS Pemrograman Mobile"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.bg,
                },
              ]}
            />
          </View>

          {/* Deskripsi */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              Deskripsi / Perintah Tugas
            </Text>
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Tuliskan instruksi atau catatan tugas..."
              placeholderTextColor={colors.textMuted}
              multiline
              style={[
                styles.input,
                styles.textArea,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.bg,
                },
              ]}
            />
          </View>

          {/* Upload File Soal / Perintah Tugas */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              File Soal / Perintah Tugas (Opsional)
            </Text>
            <TouchableOpacity
              onPress={() => void handlePickTaskFile()}
              disabled={uploadingFile}
              style={[
                styles.uploadBox,
                {
                  borderColor: taskFileUrl ? colors.primary : colors.border,
                  backgroundColor: taskFileUrl ? colors.primarySoft : colors.bg,
                },
              ]}
            >
              {uploadingFile ? (
                <ActivityIndicator size="small" color={colors.primary} />
              ) : (
                <>
                  <Ionicons
                    name={
                      taskFileUrl ? "document-text-outline" : "attach-outline"
                    }
                    size={20}
                    color={colors.primary}
                  />
                  <Text
                    numberOfLines={1}
                    style={{
                      color: colors.primary,
                      fontSize: 13,
                      fontWeight: "700",
                      flexShrink: 1,
                    }}
                  >
                    {taskFileName
                      ? `Terlampir: ${taskFileName}`
                      : "File Soal / Perintah (PDF, DOC, Gambar)"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>

          {/* Deadline */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              Deadline (YYYY-MM-DD)
            </Text>
            <TextInput
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="2026-12-20"
              placeholderTextColor={colors.textMuted}
              style={[
                styles.input,
                {
                  color: colors.text,
                  borderColor: colors.border,
                  backgroundColor: colors.bg,
                },
              ]}
            />
          </View>

          {/* Prioritas */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>
              Prioritas
            </Text>
            <View style={styles.chipRow}>
              {PRIORITIES.map((p) => {
                const active = priority === p;
                return (
                  <TouchableOpacity
                    key={p}
                    onPress={() => setPriority(p)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.bg,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#FFFFFF" : colors.text,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {p}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Status */}
          <View style={styles.fieldGroup}>
            <Text style={[styles.label, { color: colors.text }]}>Status</Text>
            <View style={styles.chipRow}>
              {STATUSES.map((s) => {
                const active = status === s;
                return (
                  <TouchableOpacity
                    key={s}
                    onPress={() => setStatus(s)}
                    style={[
                      styles.chip,
                      {
                        backgroundColor: active ? colors.primary : colors.bg,
                        borderColor: active ? colors.primary : colors.border,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active ? "#FFFFFF" : colors.text,
                        fontSize: 12,
                        fontWeight: "700",
                      }}
                    >
                      {s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>

          {/* Kategori */}
          {categories.length > 0 ? (
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.text }]}>
                Kategori
              </Text>
              <View style={styles.chipRow}>
                {categories.map((cat) => {
                  const active = categoryId === cat.id;
                  return (
                    <TouchableOpacity
                      key={cat.id}
                      onPress={() => setCategoryId(cat.id)}
                      style={[
                        styles.chip,
                        {
                          backgroundColor: active ? colors.primary : colors.bg,
                          borderColor: active ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      <Text
                        style={{
                          color: active ? "#FFFFFF" : colors.text,
                          fontSize: 12,
                          fontWeight: "700",
                        }}
                      >
                        {cat.name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          <TouchableOpacity
            onPress={() => void handleSave()}
            disabled={saving}
            style={[
              styles.saveBtn,
              { backgroundColor: colors.primary },
              saving && { opacity: 0.7 },
            ]}
          >
            {saving ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.saveBtnText}>
                {isEdit ? "Simpan Perubahan" : "Simpan Tugas"}
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, paddingBottom: 120, gap: 12 },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    alignSelf: "flex-start",
    paddingHorizontal: 12,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
  },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 14 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontWeight: "700" },
  input: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  textArea: { height: 96, paddingTop: 12, textAlignVertical: "top" },
  uploadBox: {
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingHorizontal: 12,
  },
  chipRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
  },
  saveBtn: {
    height: 46,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  saveBtnText: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
});
