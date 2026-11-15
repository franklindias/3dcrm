export function publicSupabaseEnv(): { url: string; key: string } {
  const url = import.meta.env.VITE_SUPABASE_URL
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY
  if (!url || !key) {
    throw new Error("Faltam VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.")
  }
  return { url, key }
}
