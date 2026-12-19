import { Session } from "@supabase/supabase-js";
import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { getProfileForUser } from "../lib/profile";
import { supabase } from "../lib/supabase";
import { ThemeProvider, useTheme } from "../lib/theme";

function AppStatusBar() {
  const { isDark } = useTheme();
  return <StatusBar style={isDark ? "light" : "dark"} />;
}

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [role, setRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const segments = useSegments();
  const router = useRouter();

  const fetchRole = async (user: Session["user"]) => {
    const { data, error } = await getProfileForUser(user);
    if (error) {
      console.warn("Gagal memuat peran profil:", error.message);
      setRole(null);
      return;
    }
    setRole(data?.role?.trim().toLowerCase() || null);
  };

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data: { session } }) => {
      setSession(session);
      if (session?.user) await fetchRole(session.user);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      if (session?.user) {
        await fetchRole(session.user);
      } else {
        setRole(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (loading) return;
    const inAuthGroup = segments[0] === "(auth)";
    const inTabs = segments[0] === "(tabs)";
    const inTask = segments[0] === "task";
    const inSettings = segments[0] === "settings";

    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (
      session &&
      role === "admin" &&
      !inTabs &&
      !inTask &&
      !inSettings
    ) {
      router.replace("/(tabs)");
    } else if (
      session &&
      role &&
      role !== "admin" &&
      (inAuthGroup || segments[0] === "admin")
    ) {
      router.replace("/(tabs)");
    }
  }, [session, role, loading, segments, router]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: "center", alignItems: "center" }}>
        <ActivityIndicator size="large" color="#1D4ED8" />
      </View>
    );
  }

  return (
    <ThemeProvider>
      <AppStatusBar />
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="admin" options={{ headerShown: false }} />
        <Stack.Screen name="task/[id]" />
        <Stack.Screen name="task/form" />
        <Stack.Screen name="settings" />
      </Stack>
    </ThemeProvider>
  );
}
