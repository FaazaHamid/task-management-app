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
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const STATUS_TABS = ["All", "Todo", "In Progress", "Done"] as const;
const PRIORITY_OPTIONS = ["Semua Prioritas", "High", "Medium", "Low"] as const;
const STATUS_OPTIONS = ["Todo", "In Progress", "Done"] as const;

const showAlert = (title: string, message: string) => {
  if (Platform.OS === "web") {
    window.alert(`${title}: ${message}`);
  } else {
    Alert.alert(title, message);
  }
};

export default function TasksScreen() {
  const { colors } = useTheme();
  const router = useRouter();

  const [tasks, setTasks] = useState<any[]>([]);
  const [members, setMembers] = useState<any[]>([]);
  const [isAdmin, setIsAdmin] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [search, setSearch] = useState("");
  const [statusTab, setStatusTab] =
    useState<(typeof STATUS_TABS)[number]>("All");
  const [priorityFilter, setPriorityFilter] =
    useState<(typeof PRIORITY_OPTIONS)[number]>("Semua Prioritas");
  const [memberFilter, setMemberFilter] = useState<string>("ALL");
  const [sortAsc, setSortAsc] = useState(true);

  const [showPriorityModal, setShowPriorityModal] = useState(false);
  const [showMemberModal, setShowMemberModal] = useState(false);
  const [dropdownTask, setDropdownTask] = useState<any>(null);
  const [updatingTaskId, setUpdatingTaskId] = useState<string | null>(null);

  const loadTasks = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();

    let adminFlag = false;
    if (user) {
      const { data: prof } = await supabase
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .maybeSingle();
      adminFlag = prof?.role?.trim().toLowerCase() === "admin";
      setIsAdmin(adminFlag);
    }

    const { data: taskData } = await supabase
      .from("tasks")
      .select("*, categories(name, color)")
      .order("due_date", { ascending: true });

    if (taskData) setTasks(taskData);

    // Ambil daftar anggota khusus Admin (hanya role user, tanpa admin)
    if (adminFlag) {
      const { data: profList } = await supabase
        .from("profiles")
        .select("id, full_name, email, role")
        .eq("role", "user")
        .order("full_name", { ascending: true });
      if (profList) {
        setMembers(
          profList.filter((m) => m.role?.trim().toLowerCase() !== "admin"),
        );
      }
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTasks();
    }, [loadTasks]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadTasks();
    setRefreshing(false);
  };

  const selectedMemberLabel = useMemo(() => {
    if (memberFilter === "ALL") return "Semua Anggota";
    const found = members.find((m) => m.id === memberFilter);
    return found?.full_name || found?.email?.split("@")[0] || "Anggota";
  }, [memberFilter, members]);

  // Filter dasar untuk menghitung jumlah tab status
  const baseFilteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (isAdmin && memberFilter !== "ALL" && t.user_id !== memberFilter) {
        return false;
      }
      if (
        priorityFilter !== "Semua Prioritas" &&
        t.priority !== priorityFilter
      ) {
        return false;
      }
      if (
        search.trim() &&
        !String(t.title || "")
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [tasks, isAdmin, memberFilter, priorityFilter, search]);

  // Hitung jumlah tiap status
  const counts = useMemo(() => {
    return {
      All: baseFilteredTasks.length,
      Todo: baseFilteredTasks.filter((t) => t.status === "Todo").length,
      "In Progress": baseFilteredTasks.filter((t) => t.status === "In Progress")
        .length,
      Done: baseFilteredTasks.filter((t) => t.status === "Done").length,
    };
  }, [baseFilteredTasks]);

  // Filter final + sort
  const filteredTasks = useMemo(() => {
    return baseFilteredTasks
      .filter((t) => {
        if (statusTab !== "All" && t.status !== statusTab) return false;
        return true;
      })
      .sort((a, b) => {
        const da = String(a.due_date || "");
        const db = String(b.due_date || "");
        return sortAsc ? da.localeCompare(db) : db.localeCompare(da);
      });
  }, [baseFilteredTasks, statusTab, sortAsc]);

  const getLateDays = (dueDate: string, status: string) => {
    if (!dueDate || status === "Done") return 0;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(`${dueDate}T00:00:00`);
    const diff = Math.floor(
      (today.getTime() - due.getTime()) / (1000 * 60 * 60 * 24),
    );
    return diff > 0 ? diff : 0;
  };

  const getPriorityColor = (priority: string) => {
    if (priority === "High") return colors.danger;
    if (priority === "Medium") return colors.warning;
    return colors.textMuted;
  };

  const formatDate = (iso: string) => {
    if (!iso) return "-";
    return new Date(`${iso}T12:00:00`).toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  const uploadProofForTask = async (task: any) => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: "*/*",
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;

      const file = result.assets[0];
      setUpdatingTaskId(task.id);
      const safeFileName = (file.name || `bukti-${Date.now()}`).replace(
        /[^a-zA-Z0-9._-]/g,
        "_",
      );
      const filePath = `${task.id}/${Date.now()}_${safeFileName}`;
      const response = await fetch(file.uri);
      const blob = await response.blob();

      const { error: uploadError } = await supabase.storage
        .from("task-proofs")
        .upload(filePath, blob, {
          contentType: file.mimeType || "application/octet-stream",
          upsert: true,
        });

      if (uploadError) {
        setUpdatingTaskId(null);
        showAlert("Gagal Unggah File", uploadError.message);
        return;
      }

      const { data: publicUrlData } = supabase.storage
        .from("task-proofs")
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from("tasks")
        .update({
          proof_url: publicUrlData.publicUrl,
          proof_name: file.name || safeFileName,
          submitted_at: new Date().toISOString(),
          status: "Done",
        })
        .eq("id", task.id);

      setUpdatingTaskId(null);
      if (updateError) {
        showAlert("Gagal Menyimpan Bukti", updateError.message);
        return;
      }
      void loadTasks();
    } catch (err: any) {
      setUpdatingTaskId(null);
      showAlert("Error Upload", err?.message || "Gagal mengunggah file.");
    }
  };

  const handleSelectStatus = async (task: any, nextStatus: string) => {
    setDropdownTask(null);
    if (!task || task.status === nextStatus) return;

    const hasProof = Boolean(task.proof_url || task.evidence_url);
    if (nextStatus === "Done" && !isAdmin && !hasProof) {
      const pesan =
        "Untuk menandai tugas sebagai Done, kamu harus mengunggah bukti penyelesaian tugas terlebih dahulu.";
      if (Platform.OS === "web") {
        if (
          window.confirm(
            `Unggah Bukti Penyelesaian Tugas\n\n${pesan}\n\nPilih file sekarang?`,
          )
        ) {
          void uploadProofForTask(task);
        }
      } else {
        Alert.alert("Unggah Bukti Penyelesaian Tugas", pesan, [
          { text: "Batal", style: "cancel" },
          {
            text: "Unggah Bukti",
            onPress: () => void uploadProofForTask(task),
          },
        ]);
      }
      return;
    }

    setUpdatingTaskId(task.id);
    const { error } = await supabase
      .from("tasks")
      .update({ status: nextStatus })
      .eq("id", task.id);
    setUpdatingTaskId(null);

    if (error) {
      showAlert("Gagal mengubah status", error.message);
      return;
    }
    void loadTasks();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={true}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
      >
        {/* Filter Card */}
        <View
          style={[
            styles.filterCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {/* Search Input */}
          <View
            style={[
              styles.searchBox,
              { backgroundColor: colors.bg, borderColor: colors.border },
            ]}
          >
            <Ionicons name="search" size={18} color={colors.textMuted} />
            <TextInput
              style={[styles.searchInput, { color: colors.text }]}
              placeholder="Cari judul tugas..."
              placeholderTextColor={colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
          </View>

          {/* Baris Filter: Admin (Semua Prioritas + Semua Anggota) / User (Semua Prioritas + Terdekat) */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[
                styles.selectBtn,
                { backgroundColor: colors.bg, borderColor: colors.border },
              ]}
              onPress={() => setShowPriorityModal(true)}
            >
              <Text
                numberOfLines={1}
                style={[styles.selectBtnText, { color: colors.text }]}
              >
                {priorityFilter}
              </Text>
              <Ionicons
                name="chevron-down"
                size={16}
                color={colors.textMuted}
              />
            </TouchableOpacity>

            {isAdmin ? (
              <TouchableOpacity
                style={[
                  styles.selectBtn,
                  {
                    backgroundColor: colors.bg,
                    borderColor:
                      memberFilter !== "ALL" || showMemberModal
                        ? colors.primary
                        : colors.border,
                  },
                ]}
                onPress={() => setShowMemberModal(true)}
              >
                <Text
                  numberOfLines={1}
                  style={[styles.selectBtnText, { color: colors.text }]}
                >
                  {selectedMemberLabel}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={16}
                  color={colors.textMuted}
                />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={[
                  styles.sortBtn,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
                onPress={() => setSortAsc((prev) => !prev)}
              >
                <Ionicons
                  name="swap-vertical"
                  size={15}
                  color={colors.textMuted}
                />
                <Text style={[styles.selectBtnText, { color: colors.text }]}>
                  {sortAsc ? "Terdekat" : "Terjauh"}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          {/* Khusus Admin: tombol Terdekat di baris kedua kiri */}
          {isAdmin ? (
            <View style={styles.filterRow}>
              <TouchableOpacity
                style={[
                  styles.sortBtnHalf,
                  { backgroundColor: colors.bg, borderColor: colors.border },
                ]}
                onPress={() => setSortAsc((prev) => !prev)}
              >
                <Ionicons
                  name="swap-vertical"
                  size={15}
                  color={colors.textMuted}
                />
                <Text style={[styles.selectBtnText, { color: colors.text }]}>
                  {sortAsc ? "Terdekat" : "Terjauh"}
                </Text>
              </TouchableOpacity>
              <View style={{ flex: 1 }} />
            </View>
          ) : null}

          {/* Status Tabs */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[
              styles.tabsTrack,
              { backgroundColor: colors.bg, borderColor: colors.border },
            ]}
          >
            {STATUS_TABS.map((tab) => {
              const active = statusTab === tab;
              return (
                <TouchableOpacity
                  key={tab}
                  style={[
                    styles.tabBtn,
                    active && { backgroundColor: colors.card },
                  ]}
                  onPress={() => setStatusTab(tab)}
                >
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: active ? "700" : "500",
                      color: active ? colors.text : colors.textMuted,
                    }}
                  >
                    {tab} ({counts[tab]})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <Text style={{ color: colors.textMuted, fontSize: 12 }}>
            {filteredTasks.length} dari {tasks.length} tugas · Done wajib
            lampirkan file bukti
          </Text>
        </View>

        {/* Task List Card */}
        <View
          style={[
            styles.listCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          {filteredTasks.length === 0 ? (
            <View style={{ padding: 28, alignItems: "center", gap: 6 }}>
              <Ionicons
                name="file-tray-outline"
                size={26}
                color={colors.textMuted}
              />
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                Tidak ada tugas yang cocok.
              </Text>
            </View>
          ) : (
            filteredTasks.map((task, idx) => {
              const isDone = task.status === "Done";
              const lateDays = getLateDays(task.due_date, task.status);
              const isUpdating = updatingTaskId === task.id;

              return (
                <TouchableOpacity
                  key={task.id}
                  onPress={() => router.push(`/task/${task.id}`)}
                  style={[
                    styles.taskRow,
                    idx > 0 && {
                      borderTopWidth: 1,
                      borderTopColor: colors.border,
                    },
                  ]}
                >
                  <Ionicons
                    name={isDone ? "checkmark-circle-outline" : "time-outline"}
                    size={22}
                    color={isDone ? colors.success : colors.warning}
                    style={{ marginTop: 2 }}
                  />

                  <View style={{ flex: 1, gap: 5 }}>
                    <Text
                      style={[
                        styles.taskTitle,
                        { color: isDone ? colors.textMuted : colors.text },
                        isDone && { textDecorationLine: "line-through" },
                      ]}
                    >
                      {task.title}
                    </Text>

                    <View style={styles.metaRow}>
                      <View
                        style={[
                          styles.catDot,
                          {
                            backgroundColor:
                              task.categories?.color || colors.primary,
                          },
                        ]}
                      />
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        {task.categories?.name || "Umum"} ·{" "}
                      </Text>
                      <Text
                        style={{
                          color: getPriorityColor(task.priority),
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        {task.priority}
                      </Text>
                      <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                        {" "}
                        · {formatDate(task.due_date)}
                      </Text>
                    </View>

                    {lateDays > 0 ? (
                      <Text
                        style={{
                          color: colors.danger,
                          fontSize: 12,
                          fontWeight: "600",
                        }}
                      >
                        Terlambat {lateDays} hari
                      </Text>
                    ) : null}

                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        style={[
                          styles.statusDropdown,
                          {
                            backgroundColor: colors.bg,
                            borderColor: colors.border,
                          },
                        ]}
                        onPress={(e) => {
                          e.stopPropagation?.();
                          setDropdownTask(task);
                        }}
                        disabled={isUpdating}
                      >
                        {isUpdating ? (
                          <ActivityIndicator
                            size="small"
                            color={colors.primary}
                          />
                        ) : (
                          <>
                            <Text
                              style={{
                                color: colors.text,
                                fontSize: 12,
                                fontWeight: "600",
                              }}
                            >
                              {isDone ? "Done (Unggah File)" : task.status}
                            </Text>
                            <Ionicons
                              name="chevron-down"
                              size={15}
                              color={colors.textMuted}
                            />
                          </>
                        )}
                      </TouchableOpacity>

                      <Ionicons
                        name="chevron-forward"
                        size={18}
                        color={colors.textMuted}
                      />
                    </View>
                  </View>
                </TouchableOpacity>
              );
            })
          )}
        </View>
      </ScrollView>

      {/* Modal Filter Prioritas */}
      <Modal
        visible={showPriorityModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowPriorityModal(false)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setShowPriorityModal(false)}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Filter Prioritas
            </Text>
            {PRIORITY_OPTIONS.map((opt) => {
              const selected = priorityFilter === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[
                    styles.modalItem,
                    selected && { backgroundColor: colors.primary },
                  ]}
                  onPress={() => {
                    setPriorityFilter(opt);
                    setShowPriorityModal(false);
                  }}
                >
                  <Text
                    style={{
                      color: selected ? "#FFFFFF" : colors.text,
                      fontWeight: selected ? "700" : "500",
                      fontSize: 14,
                    }}
                  >
                    {opt}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>

      {/* Modal Filter Anggota (Khusus Admin) */}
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
              Filter Anggota
            </Text>
            <TouchableOpacity
              style={[
                styles.modalItem,
                memberFilter === "ALL" && { backgroundColor: colors.primary },
              ]}
              onPress={() => {
                setMemberFilter("ALL");
                setShowMemberModal(false);
              }}
            >
              <Text
                style={{
                  color: memberFilter === "ALL" ? "#FFFFFF" : colors.text,
                  fontWeight: memberFilter === "ALL" ? "700" : "500",
                  fontSize: 14,
                }}
              >
                Semua Anggota
              </Text>
            </TouchableOpacity>

            <ScrollView style={{ maxHeight: 240 }}>
              {members.map((m) => {
                const selected = memberFilter === m.id;
                const label =
                  m.full_name || m.email?.split("@")[0] || "Anggota";
                return (
                  <TouchableOpacity
                    key={m.id}
                    style={[
                      styles.modalItem,
                      selected && { backgroundColor: colors.primary },
                    ]}
                    onPress={() => {
                      setMemberFilter(m.id);
                      setShowMemberModal(false);
                    }}
                  >
                    <Text
                      style={{
                        color: selected ? "#FFFFFF" : colors.text,
                        fontWeight: selected ? "700" : "500",
                        fontSize: 14,
                      }}
                    >
                      {label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      {/* Modal Dropdown Status */}
      <Modal
        visible={Boolean(dropdownTask)}
        transparent
        animationType="fade"
        onRequestClose={() => setDropdownTask(null)}
      >
        <Pressable
          style={styles.modalBackdrop}
          onPress={() => setDropdownTask(null)}
        >
          <View
            style={[
              styles.modalSheet,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Text style={[styles.modalTitle, { color: colors.text }]}>
              Ubah Status Tugas
            </Text>
            {STATUS_OPTIONS.map((opt) => {
              const selected = dropdownTask?.status === opt;
              const needsProof =
                opt === "Done" &&
                !isAdmin &&
                !(dropdownTask?.proof_url || dropdownTask?.evidence_url);
              return (
                <TouchableOpacity
                  key={opt}
                  style={[
                    styles.modalItem,
                    selected && { backgroundColor: colors.primary },
                  ]}
                  onPress={() =>
                    dropdownTask && void handleSelectStatus(dropdownTask, opt)
                  }
                >
                  <Text
                    style={{
                      color: selected ? "#FFFFFF" : colors.text,
                      fontWeight: selected ? "700" : "500",
                      fontSize: 14,
                    }}
                  >
                    {needsProof ? "Done (Unggah File)" : opt}
                  </Text>
                  {selected ? (
                    <Ionicons name="checkmark" size={16} color="#FFFFFF" />
                  ) : null}
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 14, gap: 14, paddingBottom: 120 },
  filterCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  searchBox: {
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  searchInput: { flex: 1, fontSize: 14 },
  filterRow: { flexDirection: "row", gap: 10 },
  selectBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  sortBtn: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  sortBtnHalf: {
    flex: 1,
    height: 40,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  selectBtnText: { fontSize: 13, fontWeight: "600", flexShrink: 1 },
  tabsTrack: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    gap: 4,
  },
  tabBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 9,
  },
  listCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
  },
  taskRow: {
    flexDirection: "row",
    gap: 12,
    padding: 16,
    alignItems: "flex-start",
  },
  taskTitle: { fontSize: 15, fontWeight: "700" },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
  },
  catDot: { width: 8, height: 8, borderRadius: 2, marginRight: 6 },
  actionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 6,
  },
  statusDropdown: {
    minWidth: 155,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalSheet: {
    width: "100%",
    maxWidth: 300,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  modalTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  modalItem: {
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
});
