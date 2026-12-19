import { Ionicons } from "@expo/vector-icons";
import { Tabs, useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import {
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { getProfileForUser } from "../../lib/profile";
import { supabase } from "../../lib/supabase";
import { useTheme } from "../../lib/theme";

const TabIconWithIndicator = ({
  name,
  color,
  size,
  focused,
  primary,
}: {
  name: any;
  color: string;
  size: number;
  focused: boolean;
  primary: string;
}) => (
  <View style={styles.tabIconWrap}>
    {focused ? (
      <View style={[styles.activeBar, { backgroundColor: primary }]} />
    ) : null}
    <Ionicons name={name} size={size} color={color} />
  </View>
);

export default function TabsLayout() {
  const { colors } = useTheme();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = useState(false);

  useFocusEffect(
    useCallback(() => {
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
    }, []),
  );

  const renderHeaderRight = () =>
    isAdmin ? (
      <View style={styles.headerActions}>
        <TouchableOpacity
          onPress={() => router.push("/admin")}
          style={[
            styles.adminBtn,
            {
              backgroundColor: colors.primarySoft,
              borderColor: colors.primary,
            },
          ]}
        >
          <Ionicons
            name="shield-checkmark-outline"
            size={14}
            color={colors.primary}
          />
          <Text style={[styles.adminBtnText, { color: colors.primary }]}>
            Admin
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => router.push("/task/form")}
          style={[styles.addBtn, { backgroundColor: colors.primary }]}
        >
          <Ionicons name="add" size={16} color="#FFFFFF" />
          <Text style={styles.addBtnText}>Tugas</Text>
        </TouchableOpacity>
      </View>
    ) : null;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.card },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        headerRight: renderHeaderRight,
        tabBarStyle: {
          backgroundColor: colors.tabBg,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 64,
          paddingBottom: 8,
          paddingTop: 4,
          flexShrink: 0,
          ...(Platform.OS === "web"
            ? {
                position: "fixed" as any,
                bottom: 0,
                left: 0,
                right: 0,
                zIndex: 50,
              }
            : {}),
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 11, fontWeight: "600" },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconWithIndicator
              name="grid-outline"
              color={color as string}
              size={size - 2}
              focused={focused}
              primary={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="tasks"
        options={{
          title: "Tugas",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconWithIndicator
              name="list-outline"
              color={color as string}
              size={size}
              focused={focused}
              primary={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: "Kalender",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconWithIndicator
              name="calendar-outline"
              color={color as string}
              size={size - 2}
              focused={focused}
              primary={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="categories"
        options={{
          title: "Kategori",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconWithIndicator
              name="folder-outline"
              color={color as string}
              size={size - 2}
              focused={focused}
              primary={colors.primary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "Pengaturan",
          tabBarIcon: ({ color, size, focused }) => (
            <TabIconWithIndicator
              name="settings-outline"
              color={color as string}
              size={size - 2}
              focused={focused}
              primary={colors.primary}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginRight: 12,
  },
  adminBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  adminBtnText: { fontSize: 12, fontWeight: "700" },
  addBtn: {
    height: 34,
    paddingHorizontal: 10,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  addBtnText: { color: "#FFFFFF", fontSize: 12, fontWeight: "700" },
  tabIconWrap: {
    alignItems: "center",
    justifyContent: "center",
    width: 48,
    paddingTop: 2,
  },
  activeBar: {
    position: "absolute",
    top: -6,
    width: 28,
    height: 3,
    borderRadius: 99,
  },
});
