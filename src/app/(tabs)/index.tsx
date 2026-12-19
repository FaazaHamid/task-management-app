import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    Modal,
    Pressable,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const STATUS_OPTIONS = ["Todo", "In Progress", "Done"] as const;

export default function DashboardScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [tasks, setTasks] = useState<any[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [dropdownTask, setDropdownTask] = useState<any>(null);

  const loadData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const { data: prof } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", user.id)
      .maybeSingle();
    setProfile(
      prof || { full_name: user.email?.split("@")[0] || "User", role: "user" },
    );

    const { data: taskData } = await supabase
      .from("tasks")
      .select("*, categories(name, color)")
      .order("due_date", { ascending: true });

    if (taskData) setTasks(taskData);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadData();
    }, [loadData]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const todayIso = useMemo(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(
      2,
      "0",
    )}-${String(d.getDate()).padStart(2, "0")}`;
  }, []);

  const isAdmin = profile?.role === "admin";
  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "Done").length;
  const inProgress = tasks.filter((t) => t.status === "In Progress").length;
  const todo = tasks.filter((t) => t.status === "Todo").length;
  const pendingReview = tasks.filter(
    (t) => (t.proof_url || t.evidence_url) && t.status !== "Done",
  ).length;
  const pct = total === 0 ? 0 : Math.round((done / total) * 100);

  const todayTasks = tasks.filter((t) => t.due_date === todayIso);
  const upcomingTasks = tasks
    .filter((t) => t.status !== "Done" && t.due_date >= todayIso)
    .slice(0, 5);

  const handleUpdateStatus = async (task: any, nextStatus: string) => {
    setDropdownTask(null);
    if (!task || task.status === nextStatus) return;

    // Wajib unggah file bukti sebelum user (non-admin) bisa menandai Done
    const hasProof = Boolean(task.proof_url || task.evidence_url);
    if (nextStatus === "Done" && !isAdmin && !hasProof) {
      router.push(`/task/${task.id}`);
      return;
    }

    const { error } = await supabase
      .from("tasks")
      .update({ status: nextStatus })
      .eq("id", task.id);

    if (!error) {
      void loadData();
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      <ScrollView
        style={styles.container}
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
        {/* Greeting */}
        <View style={styles.greetingRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.greetingTitle, { color: colors.text }]}>
              Halo, {(profile?.full_name || "User").split(" ")[0]}
            </Text>
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>
              {isAdmin
                ? "Pantau progres tim dan tinjau bukti tugas"
                : "Lihat daftar tugas aktif dan tenggat terdekatmu"}
            </Text>
          </View>
          <View
            style={[styles.roleTag, { backgroundColor: colors.primarySoft }]}
          >
            <Text
              style={{ color: colors.primary, fontSize: 11, fontWeight: "700" }}
            >
              {isAdmin ? "ADMIN" : "USER"}
            </Text>
          </View>
        </View>

        {/* Progress Banner */}
        <View style={[styles.heroCard, { backgroundColor: colors.primary }]}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>Progres Penyelesaian</Text>
              <Text style={styles.heroPercent}>{pct}% Selesai</Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeText}>
                {done}/{total} Tugas
              </Text>
            </View>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${pct}%` as any }]} />
          </View>
        </View>

        {/* 2x2 KPI Cards */}
        <View style={styles.kpiGrid}>
          {[
            { label: "Total Tugas", value: total, color: colors.primary },
            { label: "Selesai", value: done, color: colors.success },
            { label: "Dikerjakan", value: inProgress, color: colors.warning },
            {
              label: isAdmin ? "Perlu Review" : "Belum Mulai",
              value: isAdmin ? pendingReview : todo,
              color: colors.danger,
            },
          ].map((kpi) => (
            <View
              key={kpi.label}
              style={[
                styles.kpiCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <Text
                style={{
                  color: colors.textMuted,
                  fontSize: 12,
                  fontWeight: "600",
                }}
              >
                {kpi.label}
              </Text>
              <Text style={[styles.kpiValue, { color: kpi.color }]}>
                {kpi.value}
              </Text>
            </View>
          ))}
        </View>

        {/* Today Tasks */}
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>
            Tugas Hari Ini ({todayTasks.length})
          </Text>
          <TouchableOpacity onPress={() => router.push("/(tabs)/tasks")}>
            <Text
              style={{ color: colors.primary, fontSize: 12, fontWeight: "700" }}
            >
              Lihat Semua
            </Text>
          </TouchableOpacity>
        </View>

        {todayTasks.length === 0 ? (
          <View
            style={[
              styles.emptyCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <Ionicons name="sunny-outline" size={24} color={colors.textMuted} />
            <Text style={{ color: colors.textMuted, fontSize: 13 }}>
              Tidak ada tenggat tugas hari ini.
            </Text>
          </View>
        ) : (
          todayTasks.map((task) => (
            <TouchableOpacity
              key={task.id}
              onPress={() => router.push(`/task/${task.id}`)}
              style={[
                styles.taskCard,
                { backgroundColor: colors.card, borderColor: colors.border },
              ]}
            >
              <View
                style={[
                  styles.catBar,
                  { backgroundColor: task.categories?.color || colors.primary },
                ]}
              />
              <View style={{ flex: 1, gap: 4 }}>
                <Text
                  numberOfLines={1}
                  style={[styles.taskTitle, { color: colors.text }]}
                >
                  {task.title}
                </Text>
                <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                  {task.categories?.name || "Umum"} · {task.due_date}
                </Text>
              </View>
              <TouchableOpacity
                onPress={(e) => {
                  e.stopPropagation?.();
                  setDropdownTask(task);
                }}
                style={[
                  styles.statusBadge,
                  { backgroundColor: colors.primarySoft },
                ]}
              >
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: 11,
                    fontWeight: "700",
                  }}
                >
                  {task.status}
                </Text>
                <Ionicons
                  name="chevron-down"
                  size={13}
                  color={colors.primary}
                />
              </TouchableOpacity>
            </TouchableOpacity>
          ))
        )}

        {/* Upcoming Deadlines */}
        <Text
          style={[styles.sectionTitle, { color: colors.text, marginTop: 8 }]}
        >
          Tenggat Terdekat
        </Text>
        {upcomingTasks.map((task) => (
          <TouchableOpacity
            key={task.id}
            onPress={() => router.push(`/task/${task.id}`)}
            style={[
              styles.taskCard,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View
              style={[
                styles.catBar,
                { backgroundColor: task.categories?.color || colors.primary },
              ]}
            />
            <View style={{ flex: 1, gap: 3 }}>
              <Text
                numberOfLines={1}
                style={[styles.taskTitle, { color: colors.text }]}
              >
                {task.title}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {task.due_date} · {task.status}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        ))}
      </ScrollView>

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
                    dropdownTask && void handleUpdateStatus(dropdownTask, opt)
                  }
                >
                  <Text
                    style={{
                      color: selected ? "#FFFFFF" : colors.text,
                      fontWeight: selected ? "700" : "500",
                      fontSize: 14,
                    }}
                  >
                    {needsProof ? "Done (Unggah Bukti)" : opt}
                  </Text>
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
  content: { padding: 16, gap: 14, paddingBottom: 120 },
  greetingRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  greetingTitle: { fontSize: 22, fontWeight: "800" },
  roleTag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  heroCard: { borderRadius: 20, padding: 18, gap: 14 },
  heroTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  heroLabel: { color: "#DBEAFE", fontSize: 12, fontWeight: "600" },
  heroPercent: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "800",
    marginTop: 2,
  },
  heroBadge: {
    backgroundColor: "rgba(255,255,255,0.2)",
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 10,
  },
  heroBadgeText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  progressTrack: {
    height: 8,
    borderRadius: 99,
    backgroundColor: "rgba(255,255,255,0.25)",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: "#FFFFFF",
    borderRadius: 99,
  },
  kpiGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  kpiCard: {
    width: "48.5%",
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  kpiValue: { fontSize: 24, fontWeight: "800" },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: "700" },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
    gap: 6,
  },
  taskCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  catBar: { width: 4, height: 36, borderRadius: 4 },
  taskTitle: { fontSize: 14, fontWeight: "700" },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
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
    maxWidth: 280,
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 6,
  },
  modalTitle: { fontSize: 15, fontWeight: "700", marginBottom: 4 },
  modalItem: { paddingVertical: 11, paddingHorizontal: 12, borderRadius: 10 },
});
