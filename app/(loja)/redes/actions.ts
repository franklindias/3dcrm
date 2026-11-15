import { clientAction } from "@/lib/nav"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { publicSupabaseEnv } from "@/lib/supabase/env"
import { createClient } from "@/lib/supabase/server"

export type ActionState = { error: string } | null

const kinds = ["instagram", "tiktok", "metaads", "tiktokads"] as const

type FunctionBody = {
  error?: string
  authUrl?: string
  connected?: boolean
  status?: string
}

export const reuseAccounts = clientAction(async function reuseAccounts(_state: ActionState, _formData: FormData): Promise<ActionState> {
  const result = await callZernio({ action: "reuse" })
  if (result.body.connected === true) redirect("/redes?aviso=reaproveitado")
  return { error: publicError(result.body.error, "As contas já conectadas não apareceram. Tente de novo.") }
})

export const connectAccount = clientAction(async function connectAccount(_state: ActionState, formData: FormData): Promise<ActionState> {
  const kind = String(formData.get("kind") ?? "")
  if (!kinds.includes(kind as (typeof kinds)[number])) {
    return { error: "Escolha uma rede para conectar." }
  }

  const result = await callZernio({ action: "connect", kind, origin: await requestOrigin() })
  const authUrl = httpsUrl(result.body.authUrl)
  if (authUrl) redirect(authUrl)
  if (result.body.connected === true) redirect("/redes?aviso=conectado")
  return { error: publicError(result.body.error, "A conexão não abriu. Tente de novo.") }
})

export const publishPost = clientAction(async function publishPost(_state: ActionState, formData: FormData): Promise<ActionState> {
  const networks = formData.getAll("network").map(String).filter((network) =>
    network === "instagram" || network === "tiktok"
  )
  const when = formData.get("when") === "scheduled" ? "scheduled" : "now"
  const result = await callZernio({
    action: "publish",
    content: String(formData.get("content") ?? ""),
    networks,
    when,
    scheduledFor: String(formData.get("scheduledFor") ?? ""),
    mediaPath: String(formData.get("mediaPath") ?? ""),
    tiktokConsent: formData.get("preview") === "on" && formData.get("consent") === "on",
  })

  if (result.body.status === "scheduled") redirect("/redes?aviso=agendado")
  if (result.body.status === "published" || result.body.status === "partial") {
    redirect(result.body.status === "partial" ? "/redes?aviso=parcial" : "/redes?aviso=publicado")
  }
  return { error: publicError(result.body.error, "A publicação não saiu. Tente de novo.") }
})

export async function finishConnection(kind: string, accountId: string | undefined): Promise<boolean> {
  if (!kinds.includes(kind as (typeof kinds)[number])) return false
  const result = await callZernio({
    action: "complete",
    kind,
    accountId: accountId || undefined,
  })
  return result.body.connected === true
}

async function callZernio(payload: unknown): Promise<{ body: FunctionBody }> {
  const supabase = await createClient()
  const { data } = await supabase.auth.getSession()
  const token = data.session?.access_token
  if (!token) redirect("/entrar")

  const { url, key } = publicSupabaseEnv()
  const response = await fetch(`${url}/functions/v1/zernio`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      apikey: key,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
    cache: "no-store",
  })
  const body = (await response.json().catch(() => ({}))) as FunctionBody
  return { body }
}

async function requestOrigin(): Promise<string> {
  const headerList = await headers()
  const host = headerList.get("x-forwarded-host") ?? headerList.get("host")
  if (!host) return ""
  const proto = headerList.get("x-forwarded-proto") ??
    (host.startsWith("localhost") || host.startsWith("127.") ? "http" : "https")
  return `${proto}://${host}`
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null
  try {
    const url = new URL(value)
    if (url.protocol !== "https:") return null
    return url.toString()
  } catch {
    return null
  }
}

function publicError(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback
  if (value.length === 0 || value.length > 180) return fallback
  if (/bearer\s+/i.test(value) || value.includes("eyJ") || value.includes("sk_")) return fallback
  return value
}
