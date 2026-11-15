import { createClient as createSupabaseClient, type SupabaseClient } from "@supabase/supabase-js"
import { publicSupabaseEnv } from "@/lib/supabase/env"

let client: SupabaseClient | null = null

export async function createClient() {
  if (client) return client
  const { url, key } = publicSupabaseEnv()
  client = createSupabaseClient(url, key)
  return client
}
