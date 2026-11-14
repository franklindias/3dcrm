"use server"

import { FunctionsHttpError } from "@supabase/supabase-js"
import { redirect } from "next/navigation"
import { publicSupabaseEnv } from "@/lib/supabase/env"
import { createClient } from "@/lib/supabase/server"

const knownErrors = [
  "Anexe um arquivo .stl ou .3mf.",
  "O arquivo passa de 50 MB. Envie um arquivo menor.",
  "Não foi possível ler o arquivo. Tente de novo.",
  "Entre de novo para abrir o arquivo.",
  "Não foi possível anexar o arquivo a este produto.",
  "Não foi possível substituir o arquivo. Tente de novo.",
  "O arquivo não entrou. Tente de novo.",
  "Não foi possível baixar o arquivo. Tente de novo.",
  "Esse arquivo não está no produto.",
]

export type PreparedFile =
  | { error: string }
  | { path: string; objectKey: string; fileName: string; previousPath: string | null }

export type SignedFile =
  | { error: string }
  | { url: string; fileName: string }

async function requireSession() {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  if (!data?.claims) redirect("/entrar")
  const { data: sessionData } = await supabase.auth.getSession()
  const accessToken = sessionData.session?.access_token
  if (!accessToken) redirect("/entrar")
  return { supabase, accessToken }
}

async function invokeError(error: unknown, fallback: string): Promise<string> {
  if (error instanceof FunctionsHttpError && error.context instanceof Response) {
    try {
      const payload = (await error.context.json()) as { error?: unknown }
      if (typeof payload.error === "string" && knownErrors.includes(payload.error)) return payload.error
    } catch {
      return fallback
    }
  }
  return fallback
}

function asText(value: unknown): string | null {
  if (typeof value !== "string") return null
  const text = value.trim()
  if (!text || text.length > 400) return null
  return text
}

export async function prepareProductFile(input: {
  intent: "attach" | "replace"
  productId: number
  fileId: number | null
  fileName: string
  bytes: number
}): Promise<PreparedFile> {
  const fallback = input.intent === "replace"
    ? "Não foi possível substituir o arquivo. Tente de novo."
    : "Não foi possível anexar o arquivo. Tente de novo."
  if (!Number.isInteger(input.productId) || input.productId <= 0) return { error: fallback }
  if (input.intent === "replace" && (input.fileId == null || !Number.isInteger(input.fileId) || input.fileId <= 0)) {
    return { error: fallback }
  }
  if (!Number.isFinite(input.bytes)) return { error: "Não foi possível ler o arquivo. Tente de novo." }

  const { supabase, accessToken } = await requireSession()
  const body = input.intent === "attach"
    ? {
      action: "prepare",
      intent: "attach",
      productId: input.productId,
      fileName: input.fileName,
      bytes: input.bytes,
    }
    : {
      action: "prepare",
      intent: "replace",
      productId: input.productId,
      fileId: input.fileId,
      fileName: input.fileName,
      bytes: input.bytes,
    }
  const { data, error } = await supabase.functions.invoke("product-files", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, fallback) }

  const payload = data as { path?: unknown; objectKey?: unknown; fileName?: unknown; previousPath?: unknown }
  const path = asText(payload?.path)
  const objectKey = asText(payload?.objectKey)
  const name = asText(payload?.fileName)
  const previousPath = payload?.previousPath == null ? null : asText(payload.previousPath)
  if (!path || !objectKey || !name || (payload?.previousPath != null && !previousPath)) return { error: fallback }
  return { path, objectKey, fileName: name, previousPath }
}

export async function commitProductFile(input: {
  intent: "attach" | "replace"
  productId: number
  fileId: number | null
  objectKey: string
  path: string
  fileName: string
  bytes: number
}): Promise<{ error: string } | { ok: true }> {
  const fallback = input.intent === "replace"
    ? "Não foi possível substituir o arquivo. Tente de novo."
    : "O arquivo não entrou. Tente de novo."
  const { supabase, accessToken } = await requireSession()
  const body = input.intent === "attach"
    ? {
      action: "commit",
      intent: "attach",
      productId: input.productId,
      objectKey: input.objectKey,
      path: input.path,
      fileName: input.fileName,
      bytes: input.bytes,
    }
    : {
      action: "commit",
      intent: "replace",
      productId: input.productId,
      fileId: input.fileId,
      objectKey: input.objectKey,
      path: input.path,
      fileName: input.fileName,
      bytes: input.bytes,
    }
  const { data, error } = await supabase.functions.invoke("product-files", {
    body,
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, fallback) }
  if (!data || typeof data !== "object" || !("ok" in data) || data.ok !== true) return { error: fallback }
  return { ok: true }
}

export async function signProductFile(fileId: number): Promise<SignedFile> {
  if (!Number.isInteger(fileId) || fileId <= 0) {
    return { error: "Não foi possível baixar o arquivo. Tente de novo." }
  }
  const { supabase, accessToken } = await requireSession()
  const { data, error } = await supabase.functions.invoke("product-files", {
    body: { action: "sign", fileId },
    headers: { Authorization: `Bearer ${accessToken}` },
  })
  if (error) return { error: await invokeError(error, "Não foi possível baixar o arquivo. Tente de novo.") }

  const payload = data as { signedUrl?: unknown; fileName?: unknown }
  const signedUrl = typeof payload?.signedUrl === "string" && payload.signedUrl.length <= 2000
    ? payload.signedUrl.trim()
    : null
  const fileName = asText(payload?.fileName)
  if (!signedUrl || !fileName) return { error: "Não foi possível baixar o arquivo. Tente de novo." }

  const { url } = publicSupabaseEnv()
  let parsed: URL
  let base: URL
  try {
    parsed = new URL(signedUrl)
    base = new URL(url)
  } catch {
    return { error: "Não foi possível baixar o arquivo. Tente de novo." }
  }
  if (parsed.origin !== base.origin || !parsed.pathname.includes("/object/sign/product-files/")) {
    return { error: "Não foi possível baixar o arquivo. Tente de novo." }
  }
  return { url: parsed.toString(), fileName }
}
