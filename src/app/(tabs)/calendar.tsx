import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

function toIso(y: number, m: number, d: number): string {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

export default function CalendarScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [tasks, setTasks] = useState<any[]>([]);

  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    toIso(now.getFullYear(), now.getMonth(), now.getDate()),
  );

  const loadTasks = useCallback(async () => {
    const { data } = await supabase
      .from("tasks")
      .select("*, categories(name, color)");
    if (data) setTasks(data);
  }, []);

  useFocusEffect(
    useCallback(() => {
      void loadTasks();
    }, [loadTasks]),
  );

  const cells = useMemo(() => {
    const firstDay = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const list: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) list.push(null);
    for (let d = 1; d <= totalDays; d++) list.push(d);
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [year, month]);

  const dateHasTasks = useMemo(() => {
    const set = new Set<string>();
    tasks.forEach((t) => set.add(t.due_date));
    return set;
  }, [tasks]);

  const selectedTasks = useMemo(
    () => tasks.filter((t) => t.due_date === selectedDate),
    [tasks, selectedDate],
  );

  const changeMonth = (delta: number) => {
    const next = new Date(year, month + delta, 1);
    setYear(next.getFullYear());
    setMonth(next.getMonth());
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.bg }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={true}
    >
      <View
        style={[
          styles.calendarCard,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <View style={styles.monthHeader}>
          <TouchableOpacity
            onPress={() => changeMonth(-1)}
            style={[styles.navBtn, { borderColor: colors.border }]}
          >
            <Ionicons name="chevron-back" size={18} color={colors.text} />
          </TouchableOpacity>
          <Text style={[styles.monthTitle, { color: colors.text }]}>
            {MONTHS[month]} {year}
          </Text>
          <TouchableOpacity
            onPress={() => changeMonth(1)}
            style={[styles.navBtn, { borderColor: colors.border }]}
          >
            <Ionicons name="chevron-forward" size={18} color={colors.text} />
          </TouchableOpacity>
        </View>

        <View style={styles.weekRow}>
          {DAYS.map((day) => (
            <Text
              key={day}
              style={[styles.weekLabel, { color: colors.textMuted }]}
            >
              {day}
            </Text>
          ))}
        </View>

        <View style={styles.grid}>
          {cells.map((day, idx) => {
            if (!day)
              return <View key={`empty-${idx}`} style={styles.dayCell} />;
            const iso = toIso(year, month, day);
            const isSelected = iso === selectedDate;
            const hasTask = dateHasTasks.has(iso);
            return (
              <TouchableOpacity
                key={iso}
                onPress={() => setSelectedDate(iso)}
                style={[
                  styles.dayCell,
                  isSelected && {
                    backgroundColor: colors.primary,
                    borderRadius: 12,
                  },
                ]}
              >
                <Text
                  style={{
                    fontSize: 13,
                    fontWeight: isSelected ? "800" : "600",
                    color: isSelected ? "#FFFFFF" : colors.text,
                  }}
                >
                  {day}
                </Text>
                {hasTask ? (
                  <View
                    style={[
                      styles.markerDot,
                      {
                        backgroundColor: isSelected
                          ? "#FFFFFF"
                          : colors.primary,
                      },
                    ]}
                  />
                ) : null}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View style={styles.selectedHeader}>
        <Text style={[styles.selectedTitle, { color: colors.text }]}>
          Agenda {selectedDate} ({selectedTasks.length})
        </Text>
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: "/task/form",
              params: { dueDate: selectedDate },
            })
          }
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Tambah</Text>
        </TouchableOpacity>
      </View>

      {selectedTasks.length === 0 ? (
        <View
          style={[
            styles.emptyCard,
            { backgroundColor: colors.card, borderColor: colors.border },
          ]}
        >
          <Text style={{ color: colors.textMuted, fontSize: 13 }}>
            Belum ada tugas pada tanggal ini.
          </Text>
        </View>
      ) : (
        selectedTasks.map((task) => (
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
                styles.colorBar,
                { backgroundColor: task.categories?.color || colors.primary },
              ]}
            />
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[styles.taskTitle, { color: colors.text }]}>
                {task.title}
              </Text>
              <Text style={{ color: colors.textMuted, fontSize: 12 }}>
                {task.categories?.name || "Umum"} · {task.status}
              </Text>
            </View>
            <Ionicons
              name="chevron-forward"
              size={18}
              color={colors.textMuted}
            />
          </TouchableOpacity>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: 16, gap: 14, paddingBottom: 120 },
  calendarCard: { borderRadius: 20, borderWidth: 1, padding: 14, gap: 10 },
  monthHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  monthTitle: { fontSize: 16, fontWeight: "800" },
  weekRow: { flexDirection: "row" },
  weekLabel: { flex: 1, textAlign: "center", fontSize: 11, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  dayCell: {
    width: "14.28%",
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
  },
  markerDot: { width: 5, height: 5, borderRadius: 99 },
  selectedHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  selectedTitle: { fontSize: 15, fontWeight: "700" },
  addBtn: {
    height: 36,
    paddingHorizontal: 12,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  emptyCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    alignItems: "center",
  },
  taskCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  colorBar: { width: 4, height: 34, borderRadius: 4 },
  taskTitle: { fontSize: 14, fontWeight: "700" },
});
