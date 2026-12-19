import type { User } from "@supabase/supabase-js";
import { supabase } from "./supabase";

export async function getProfileForUser(user: User) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, role, full_name, email")
    .eq("id", user.id)
    .maybeSingle();

  if (error || data || !user.email) return { data, error };

  return supabase
    .from("profiles")
    .select("id, role, full_name, email")
    .eq("email", user.email)
    .maybeSingle();
}
