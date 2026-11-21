import { redirect } from "next/navigation";
import { isConfigured } from "@/lib/env";
import { getSessionUser } from "@/lib/supabase/server";

export default async function Home() {
  if (!isConfigured()) redirect("/setup");
  const { user } = await getSessionUser();
  redirect(user ? "/dashboard" : "/login");
}
