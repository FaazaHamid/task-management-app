import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { getProfileForUser } from "../lib/profile";
import { supabase } from "../lib/supabase";
import { useTheme } from "../lib/theme";

type Props = {
  title: string;
  initials?: string;
  subtitle?: string;
  addTask?: boolean;
};

export function TaskflowHeader({
  title,
  initials = "NP",
  subtitle,
  addTask = true,
}: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const [isAdmin, setIsAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.auth.getUser().then(async ({ data: { user } }) => {
      if (!user || !active) return;
      const { data: profile } = await getProfileForUser(user);
      if (active) {
        setIsAdmin(profile?.role?.trim().toLowerCase() === "admin");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <View
      style={[
        styles.header,
        { backgroundColor: colors.card, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.titleGroup}>
        <View
          style={[
            styles.avatar,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {initials}
          </Text>
        </View>
        <View style={styles.heading}>
          <Text
            style={[styles.title, { color: colors.text }]}
            numberOfLines={1}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colors.primary }]}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {addTask && isAdmin ? (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Tambah tugas"
          style={[styles.addButton, { backgroundColor: colors.primary }]}
          onPress={() => router.push("/task/form")}
        >
          <Ionicons name="add" size={18} color="#fff" />
          <Text style={styles.addText}>Tugas</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    borderBottomWidth: 1,
  },
  titleGroup: { flexDirection: "row", alignItems: "center", flex: 1, gap: 10 },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { fontSize: 11, fontWeight: "700" },
  heading: { flex: 1 },
  title: { fontSize: 16, fontWeight: "700" },
  subtitle: { fontSize: 11, fontWeight: "700", marginTop: 1 },
  addButton: {
    height: 36,
    minWidth: 84,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 2,
    marginLeft: 8,
  },
  addText: { color: "#fff", fontSize: 12, fontWeight: "600" },
});
