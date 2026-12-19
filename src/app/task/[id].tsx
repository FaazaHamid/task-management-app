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
import { TaskflowHeader } from "../../components/taskflow-header";
import { getProfileForUser } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function TaskDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const taskId = Array.isArray(id) ? id[0] : id;

  const [task, setTask] = useState<any>(null);
  const [ownerName, setOwnerName] = useState<string>("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const router = useRouter();
  const { colors } = useTheme();

  const handleGoBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)");
    }
  };

  const fetchTask = useCallback(async () => {
    if (!taskId) {
      setLoading(false);
      setErrorMsg("ID tugas tidak valid.");
      return;
    }

    setLoading(true);
    setErrorMsg("");

    const { data, error } = await supabase
      .from("tasks")
      .select("*, categories(name, color)")
      .eq("id", taskId)
      .maybeSingle();

    if (error) {
      console.error("DETAIL TASK ERROR:", error);
      setErrorMsg(error.message);
      setTask(null);
      setLoading(false);
      return;
    }

    if (!data) {
      setErrorMsg("Tugas tidak ditemukan.");
      setTask(null);
      setLoading(false);
      return;
    }

    setTask(data);

    if (data.user_id) {
      const { data: ownerProfile } = await supabase
        .from("profiles")
        .select("full_name, email")
        .eq("id", data.user_id)
        .maybeSingle();
      setOwnerName(
        ownerProfile?.full_name || ownerProfile?.email?.split("@")[0] || "",
      );
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: profile, error: profError } = await getProfileForUser(user);
      if (profError) {
        console.error("Gagal memuat peran pengguna:", profError.message);
      }
      setIsAdmin(profile?.role?.trim().toLowerCase() === "admin");
    }

    setLoading(false);
  }, [taskId]);

  useFocusEffect(
    useCallback(() => {
      void fetchTask();
    }, [fetchTask]),
  );

  const handleUploadProof = async () => {
    if (!taskId) return;

    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      const file = result.assets[0];
      setUploading(true);

      const safeFileName = (file.name || `bukti-${Date.now()}`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_",
      );
      const filePath = `${taskId}/${Date.now()}_${safeFileName}`;

      const response = await fetch(file.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("task-proofs")
        .upload(filePath, blob, {
          contentType: file.mimeType || "application/octet-stream",
          upsert: true,
        });

      if (uploadError) {
        setUploading(false);
        showAlert("Gagal Unggah File", uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("task-proofs")
        .getPublicUrl(filePath);

      const proofUrl = publicUrlData.publicUrl;

      const { error: updateError } = await supabase
        .from("tasks")
        .update({
          proof_url: proofUrl,
          proof_name: file.name || safeFileName,
          submitted_at: new Date().toISOString(),
        })
        .eq("id", taskId);

      setUploading(false);

      if (updateError) {
        showAlert("Gagal Menyimpan Bukti", updateError.message);
        return;
      }

      showAlert(
        "Berhasil",
        `File "${file.name || safeFileName}" berhasil dikirim.`,
      );
      void fetchTask();
    } catch (err: any) {
      setUploading(false);
      showAlert(
        "Error Upload",
        err?.message || "Terjadi kesalahan saat mengunggah file.",
      );
    }
  };

  const openFileUrl = async (url: string) => {
    try {
      if (Platform.OS === "web") {
        window.open(url, "_blank");
      } else {
        await Linking.openURL(url);
      }
    } catch {
      showAlert("Gagal Membuka File", "Tidak dapat membuka tautan file.");
    }
  };

  const changeStatus = async (status: string) => {
    if (!taskId) return;

    const hasProof = Boolean(task?.proof_url || task?.evidence_url);
    if (status === "Done" && !isAdmin && !hasProof) {
      const pesan =
        "Untuk menandai tugas sebagai Done, kamu harus mengunggah bukti penyelesaian tugas terlebih dahulu.";
      if (Platform.OS === "web") {
        const mauUpload = window.confirm(
          `Unggah Bukti Penyelesaian Tugas\n\n${pesan}\n\nPilih file sekarang?`,
        );
        if (mauUpload) {
          void handleUploadProof();
        }
      } else {
        Alert.alert("Unggah Bukti Penyelesaian Tugas", pesan, [
          { text: "Batal", style: "cancel" },
          {
            text: "Unggah Bukti",
            onPress: () => void handleUploadProof(),
          },
        ]);
      }
      return;
    }

    const { error } = await supabase
      .from("tasks")
      .update({ status })
      .eq("id", taskId);
    if (error) {
      showAlert("Gagal memperbarui status", error.message);
      return;
    }
    void fetchTask();
  };

  const executeDelete = async () => {
    if (!taskId) return;
    const { error } = await supabase.from("tasks").delete().eq("id", taskId);
    if (error) {
      showAlert("Gagal menghapus tugas", error.message);
      return;
    }
    handleGoBack();
  };

  const handleDelete = () => {
    if (Platform.OS === "web") {
      if (window.confirm("Yakin ingin menghapus tugas ini?")) {
        void executeDelete();
      }
      return;
    }
    Alert.alert("Hapus Tugas", "Yakin ingin menghapus tugas ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => void executeDelete(),
      },
    ]);
  };

  if (loading) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <TaskflowHeader title="Detail Tugas" />
        <Text style={[styles.loading, { color: colors.textMuted }]}>
          Memuat...
        </Text>
      </View>
    );
  }

  if (errorMsg || !task) {
    return (
      <View style={[styles.container, { backgroundColor: colors.bg }]}>
        <TaskflowHeader title="Detail Tugas" />
        <View style={styles.content}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
                alignSelf: "flex-start",
              },
            ]}
            onPress={handleGoBack}
          >
            <Ionicons name="arrow-back" size={16} color={colors.text} />
            <Text style={[styles.actionText, { color: colors.text }]}>
              Kembali
            </Text>
          </TouchableOpacity>
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              {errorMsg || "Tugas tidak ditemukan."}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  const displayTaskFileUrl = task.task_file_url || task.attachment_url;
  const displayTaskFileName =
    task.task_file_name || task.attachment_name || "Unduh File Soal";

  const displayProofUrl = task.proof_url || task.evidence_url;
  const displayProofName =
    task.proof_name ||
    task.evidence_name ||
    (displayProofUrl ? "File Bukti Terunggah" : "");

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <TaskflowHeader title="Detail Tugas" />
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={true}
      >
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={[
              styles.actionButton,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
            onPress={handleGoBack}
          >
            <Ionicons name="arrow-back" size={16} color={colors.text} />
            <Text style={[styles.actionText, { color: colors.text }]}>
              Kembali
            </Text>
          </TouchableOpacity>

          {isAdmin ? (
            <>
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  { backgroundColor: colors.card, borderColor: colors.border },
                ]}
                onPress={() =>
                  router.push({
                    pathname: "/task/form",
                    params: { id: task.id },
                  })
                }
              >
                <Ionicons
                  name="create-outline"
                  size={16}
                  color={colors.primary}
                />
                <Text style={[styles.actionText, { color: colors.primary }]}>
                  Edit
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.deleteButton}
                onPress={handleDelete}
              >
                <Text style={styles.deleteText}>Hapus</Text>
              </TouchableOpacity>
            </>
          ) : null}
        </View>

        <View
          style={[
            styles.detailCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={[styles.title, { color: colors.text }]}>
            {task.title}
          </Text>
          <Text style={[styles.description, { color: colors.textMuted }]}>
            {task.description || "Tidak ada deskripsi."}
          </Text>

          {/* File Soal / Perintah Tugas dari Admin */}
          {displayTaskFileUrl ? (
            <TouchableOpacity
              onPress={() => void openFileUrl(displayTaskFileUrl)}
              style={[
                styles.taskFileBox,
                {
                  borderColor: colors.primary,
                  backgroundColor: colors.primarySoft,
                },
              ]}
            >
              <Ionicons
                name="document-text-outline"
                size={22}
                color={colors.primary}
              />
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    fontSize: 11,
                    color: colors.primary,
                    fontWeight: "700",
                  }}
                >
                  File Soal / Perintah Tugas
                </Text>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 13,
                    color: colors.text,
                    fontWeight: "600",
                    marginTop: 2,
                  }}
                >
                  {displayTaskFileName}
                </Text>
              </View>
              <Ionicons
                name="download-outline"
                size={20}
                color={colors.primary}
              />
            </TouchableOpacity>
          ) : null}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={styles.metaRow}>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
                Deadline
              </Text>
              <Text style={[styles.metaValue, { color: colors.text }]}>
                {new Date(`${task.due_date}T12:00:00`).toLocaleDateString(
                  "id-ID",
                  {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  },
                )}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
                Prioritas
              </Text>
              <Text
                style={[
                  styles.metaValue,
                  {
                    color:
                      task.priority === "High" ? colors.danger : colors.text,
                  },
                ]}
              >
                {task.priority}
              </Text>
            </View>
            <View style={styles.metaItem}>
              <Text style={[styles.metaLabel, { color: colors.textMuted }]}>
                Kategori
              </Text>
              <Text style={[styles.metaValue, { color: colors.primary }]}>
                {task.categories?.name || "Umum"}
              </Text>
            </View>
          </View>

          {ownerName ? (
            <Text style={[styles.ownerText, { color: colors.textMuted }]}>
              Ditugaskan ke: {ownerName}
            </Text>
          ) : null}
          <View style={[styles.divider, { backgroundColor: colors.border }]} />

          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Bukti Pengumpulan Tugas
          </Text>

          {displayProofUrl ? (
            <View style={styles.uploadedEvidence}>
              <Text style={styles.uploadedTitle}>Bukti Terunggah</Text>
              <Text style={[styles.fileName, { color: colors.text }]}>
                {displayProofName}
              </Text>
              {task.submitted_at ? (
                <Text
                  style={[styles.submittedText, { color: colors.textMuted }]}
                >
                  Dikirim:{" "}
                  {new Date(task.submitted_at).toLocaleString("id-ID", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </Text>
              ) : null}
              <TouchableOpacity
                onPress={() => void openFileUrl(displayProofUrl)}
              >
                <Text style={[styles.downloadText, { color: colors.primary }]}>
                  Buka / Unduh Bukti
                </Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View
              style={[
                styles.noEvidence,
                {
                  backgroundColor: colors.bg,
                  borderColor: colors.border,
                },
              ]}
            >
              <Ionicons
                name="document-attach-outline"
                size={20}
                color={colors.textMuted}
              />
              <Text
                style={[styles.noEvidenceText, { color: colors.textMuted }]}
              >
                Belum ada bukti tugas yang terunggah.
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[
              styles.uploadButton,
              { backgroundColor: colors.primary },
              uploading && { opacity: 0.7 },
            ]}
            onPress={() => void handleUploadProof()}
            disabled={uploading}
          >
            {uploading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="cloud-upload-outline" size={18} color="#fff" />
                <Text style={styles.uploadButtonText}>
                  {displayProofUrl
                    ? "Ganti / Kirim Ulang File Bukti"
                    : "Pilih & Kirim File Bukti"}
                </Text>
              </>
            )}
          </TouchableOpacity>

          {isAdmin && displayProofUrl ? (
            <>
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />
              <Text style={[styles.sectionTitle, { color: colors.text }]}>
                Verifikasi Admin
              </Text>
              <View style={styles.verifyBox}>
                <Text style={styles.waitingText}>
                  Periksa bukti lalu pilih tindakan:
                </Text>
                <View style={styles.verifyActions}>
                  <TouchableOpacity
                    style={styles.approveButton}
                    onPress={() => changeStatus("Done")}
                  >
                    <Text style={styles.verifyButtonText}>Setujui Bukti</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.revisionButton}
                    onPress={() => changeStatus("In Progress")}
                  >
                    <Text style={styles.revisionText}>Minta Revisi</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </>
          ) : null}

          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Ubah Status Tugas
          </Text>
          <View
            style={[styles.statusRow, { backgroundColor: colors.primarySoft }]}
          >
            {["Todo", "In Progress", "Done"].map((status) => {
              const active = task.status === status;
              const needsProof =
                status === "Done" && !isAdmin && !displayProofUrl;
              const activeColor =
                status === "Done" ? colors.success : colors.primary;

              return (
                <TouchableOpacity
                  key={status}
                  style={[
                    styles.statusButton,
                    active && { backgroundColor: activeColor },
                    needsProof && { opacity: 0.65 },
                  ]}
                  onPress={() => changeStatus(status)}
                >
                  <Text
                    style={[
                      styles.statusText,
                      { color: active ? "#fff" : colors.textMuted },
                    ]}
                  >
                    {needsProof ? "🔒 Done" : status}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {!isAdmin && !displayProofUrl ? (
            <Text
              style={{
                color: colors.textMuted,
                fontSize: 11,
                marginTop: 8,
              }}
            >
              * Unggah file bukti terlebih dahulu untuk mengaktifkan status
              Done.
            </Text>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  loading: { padding: 24 },
  content: { padding: 14, paddingBottom: 120 },
  errorBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ef4444",
    backgroundColor: "#fee2e2",
  },
  errorText: { color: "#b91c1c", fontSize: 13 },
  actionRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  actionButton: {
    flexDirection: "row",
    gap: 6,
    minWidth: 84,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  actionText: { fontSize: 12, fontWeight: "700" },
  deleteButton: {
    minWidth: 76,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#fecaca",
    backgroundColor: "#fef2f2",
    marginLeft: "auto",
  },
  deleteText: { color: "#dc2626", fontSize: 12, fontWeight: "700" },
  detailCard: { borderWidth: 1, borderRadius: 16, padding: 18 },
  title: { fontSize: 19, fontWeight: "700" },
  description: { fontSize: 13, lineHeight: 20, marginTop: 8, marginBottom: 16 },
  taskFileBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 8,
  },
  divider: { height: 1, marginVertical: 14 },
  metaRow: { flexDirection: "row", justifyContent: "space-between" },
  metaItem: { flex: 1 },
  metaLabel: { fontSize: 11 },
  metaValue: { fontSize: 12, fontWeight: "700", marginTop: 6 },
  ownerText: { fontSize: 11, marginTop: 12 },
  sectionTitle: { fontSize: 14, fontWeight: "700", marginBottom: 10 },
  uploadedEvidence: {
    backgroundColor: "#f0fdf4",
    borderColor: "#bbf7d0",
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  uploadedTitle: { color: "#15803d", fontWeight: "700", fontSize: 13 },
  fileName: { fontSize: 12, marginTop: 8, fontWeight: "600" },
  submittedText: { fontSize: 11, marginTop: 4 },
  downloadText: { fontWeight: "700", marginTop: 10, fontSize: 12 },
  noEvidence: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  noEvidenceText: { fontSize: 11, flex: 1 },
  uploadButton: {
    marginTop: 12,
    height: 44,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  uploadButtonText: { color: "#fff", fontSize: 13, fontWeight: "700" },
  verifyBox: {
    backgroundColor: "#fffbeb",
    borderColor: "#fde68a",
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  waitingText: { color: "#b45309", fontSize: 13, fontWeight: "700" },
  verifyActions: { flexDirection: "row", gap: 8, marginTop: 12 },
  approveButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#16a34a",
  },
  revisionButton: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#fff",
    borderWidth: 1,
    borderColor: "#fecaca",
  },
  verifyButtonText: { color: "#fff", fontSize: 12, fontWeight: "700" },
  revisionText: { color: "#dc2626", fontSize: 12, fontWeight: "700" },
  statusRow: {
    minHeight: 52,
    flexDirection: "row",
    padding: 4,
    borderRadius: 14,
  },
  statusButton: {
    flex: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  statusText: { fontSize: 12, fontWeight: "700" },
});
