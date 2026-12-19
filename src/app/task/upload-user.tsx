import { Ionicons } from "@expo/vector-icons";
import * as DocumentPicker from "expo-document-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Linking,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const showAlert = (title: string, message: string, onOk?: () => void) => {
  if (Platform.OS === "web") {
    window.alert(`${title}\n\n${message}`);
    onOk?.();
  } else {
    Alert.alert(title, message, [{ text: "OK", onPress: onOk }]);
  }
};

export default function UploadUserTaskScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();

  const [task, setTask] = useState<any>(null);
  const [selectedFile, setSelectedFile] = useState<any>(null);
  const [loadingTask, setLoadingTask] = useState(true);
  const [uploading, setUploading] = useState(false);

  const loadTask = useCallback(async () => {
    if (!id) {
      setLoadingTask(false);
      return;
    }
    setLoadingTask(true);
    const { data, error } = await supabase
      .from("tasks")
      .select("*, categories(name, color)")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) {
      setTask(data);
    }
    setLoadingTask(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void loadTask();
    }, [loadTask]),
  );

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

  const handleSubmitProof = async () => {
    if (!task) {
      showAlert("Error", "Data tugas tidak ditemukan.");
      return;
    }
    if (!selectedFile) {
      showAlert(
        "Validasi",
        "Pilih file bukti penyelesaian tugas terlebih dahulu.",
      );
      return;
    }

    setUploading(true);
    try {
      const safeName = (selectedFile.name || `bukti-${Date.now()}`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_",
      );
      const filePath = `user-submissions/${task.id}/${Date.now()}_${safeName}`;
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
        showAlert("Gagal Upload", uploadErr.message);
        return;
      }

      const { data: pubData } = supabase.storage
        .from("task-proofs")
        .getPublicUrl(filePath);

      const { error: updateErr } = await supabase
        .from("tasks")
        .update({
          proof_url: pubData.publicUrl,
          proof_name: selectedFile.name || safeName,
          submitted_at: new Date().toISOString(),
          status: "Done",
        })
        .eq("id", task.id);

      setUploading(false);

      if (updateErr) {
        showAlert("Gagal Menyimpan", updateErr.message);
        return;
      }

      showAlert(
        "Berhasil",
        "File bukti tugas berhasil dikirim dan status berubah menjadi Done.",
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
      showAlert(
        "Error Upload",
        err?.message || "Terjadi kesalahan saat upload.",
      );
    }
  };

  if (loadingTask) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bg }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
    >
      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.badgeText, { color: colors.primary }]}>
          KIRIM BUKTI TUGAS (USER)
        </Text>
        <Text style={[styles.title, { color: colors.text }]}>
          {task?.title || "Tugas tidak ditemukan"}
        </Text>
        {task?.description ? (
          <Text style={[styles.desc, { color: colors.textMuted }]}>
            {task.description}
          </Text>
        ) : null}
        <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
          Kategori: {task?.categories?.name || "Umum"} · Deadline:{" "}
          {task?.due_date || "-"} · Status: {task?.status || "-"}
        </Text>
      </View>

      {task?.proof_url ? (
        <View
          style={[
            styles.card,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.label, { color: colors.text }]}>
            File Saat Ini
          </Text>
          <TouchableOpacity
            style={[
              styles.filePreview,
              { backgroundColor: colors.bg, borderColor: colors.border },
            ]}
            onPress={() => void Linking.openURL(task.proof_url)}
          >
            <Ionicons
              name="document-text-outline"
              size={20}
              color={colors.primary}
            />
            <Text
              numberOfLines={1}
              style={{ flex: 1, color: colors.primary, fontWeight: "600" }}
            >
              {task.proof_name || "Lihat File Bukti"}
            </Text>
            <Ionicons name="open-outline" size={18} color={colors.primary} />
          </TouchableOpacity>
        </View>
      ) : null}

      <View
        style={[
          styles.card,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.label, { color: colors.text }]}>
          Pilih File Bukti Penyelesaian *
        </Text>
        <TouchableOpacity
          style={[
            styles.uploadBox,
            { backgroundColor: colors.bg, borderColor: colors.primary },
          ]}
          onPress={() => void handlePickFile()}
        >
          <Ionicons
            name="cloud-upload-outline"
            size={28}
            color={colors.primary}
          />
          <Text
            style={{
              color: colors.text,
              fontSize: 14,
              fontWeight: "600",
              textAlign: "center",
            }}
          >
            {selectedFile
              ? selectedFile.name
              : "Ketuk untuk pilih file (PDF, JPG, PNG, DOCX, ZIP)"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.submitBtn,
            {
              backgroundColor: colors.primary,
              opacity: uploading || !task ? 0.7 : 1,
            },
          ]}
          onPress={() => void handleSubmitProof()}
          disabled={uploading || !task}
        >
          {uploading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.submitBtnText}>Kirim Bukti & Tandai Done</Text>
          )}
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 40 },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    gap: 10,
  },
  badgeText: { fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
  title: { fontSize: 18, fontWeight: "800" },
  desc: { fontSize: 13, lineHeight: 19 },
  label: { fontSize: 13, fontWeight: "700" },
  filePreview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderRadius: 14,
    padding: 24,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitBtnText: { color: "#FFFFFF", fontSize: 15, fontWeight: "700" },
});
