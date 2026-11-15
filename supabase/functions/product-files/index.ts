import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"
import { acceptProductFile } from "../_shared/domain.ts"
import { corsHeaders, preflight } from "../_shared/cors.ts"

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

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const fileName = z.string().trim().min(1).max(180)
const bytes = z.number()
const productId = z.number().int().positive()
const objectKey = z.string().trim().regex(uuidPattern)

const requestBody = z.union([
  z.object({
    action: z.literal("prepare"),
    intent: z.literal("attach"),
    productId,
    fileName,
    bytes,
  }),
  z.object({
    action: z.literal("prepare"),
    intent: z.literal("replace"),
    productId,
    fileId: z.number().int().positive(),
    fileName,
    bytes,
  }),
  z.object({
    action: z.literal("commit"),
    intent: z.literal("attach"),
    productId,
    objectKey,
    path: z.string().trim().min(1).max(400),
    fileName,
    bytes,
  }),
  z.object({
    action: z.literal("commit"),
    intent: z.literal("replace"),
    productId,
    fileId: z.number().int().positive(),
    objectKey,
    path: z.string().trim().min(1).max(400),
    fileName,
    bytes,
  }),
  z.object({
    action: z.literal("sign"),
    fileId: z.number().int().positive(),
  }),
])

type Command = z.infer<typeof requestBody>

type FileRow = {
  id: number
  file_name: string
  storage_path: string
}

function json(body: unknown, status = 200): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

function publishableKey(): string | null {
  const direct = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY")
  if (direct) return direct
  const raw = Deno.env.get("SUPABASE_PUBLISHABLE_KEYS")
  if (!raw) return null
  try {
    const parsed = JSON.parse(raw) as Record<string, string>
    return parsed.default ?? Object.values(parsed)[0] ?? null
  } catch {
    return null
  }
}

function canonicalFileName(name: string): string | null {
  const trimmed = name.trim()
  const slash = Math.max(trimmed.lastIndexOf("/"), trimmed.lastIndexOf("\\"))
  const base = (slash >= 0 ? trimmed.slice(slash + 1) : trimmed).trim()
  if (base.length < 1 || base.length > 180) return null
  if (base.includes("..") || base.includes("/") || base.includes("\\")) return null
  return base
}

function storagePath(ownerId: string, product: number, key: string, name: string): string | null {
  if (!uuidPattern.test(ownerId) || !uuidPattern.test(key)) return null
  if (!Number.isInteger(product) || product <= 0) return null
  if (!name || name.includes("/") || name.includes("\\") || name.includes("..")) return null
  return `${ownerId}/${product}/${key}/${name}`
}

function readListedSize(item: { metadata?: unknown } | undefined): number | null {
  if (!item?.metadata || typeof item.metadata !== "object") return null
  const metadata = item.metadata as { size?: unknown; contentLength?: unknown }
  const raw = metadata.size ?? metadata.contentLength
  const size = typeof raw === "number" ? raw : typeof raw === "string" ? Number(raw) : Number.NaN
  if (!Number.isInteger(size) || size < 0) return null
  return size
}

async function objectByteSize(supabase: SupabaseClient, path: string): Promise<number | null> {
  const slash = path.lastIndexOf("/")
  if (slash <= 0) return null
  const folder = path.slice(0, slash)
  const name = path.slice(slash + 1)
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const { data, error } = await supabase.storage.from("product-files").list(folder, { limit: 100 })
    if (!error && data) {
      const size = readListedSize(data.find((item) => item.name === name))
      if (size != null) return size
    }
    if (attempt < 2) await new Promise((resolve) => setTimeout(resolve, 250))
  }
  return null
}

async function ownsProduct(supabase: SupabaseClient, id: number): Promise<boolean> {
  const { data, error } = await supabase.from("products").select("id").eq("id", id).maybeSingle()
  return !error && data != null
}

async function loadFile(
  supabase: SupabaseClient,
  fileId: number,
  product: number,
): Promise<FileRow | null> {
  const { data, error } = await supabase
    .from("product_files")
    .select("id, file_name, storage_path")
    .eq("id", fileId)
    .eq("product_id", product)
    .maybeSingle()
  if (error || !data) return null
  return data as FileRow
}

function refused(name: string, size: number): string | null {
  const fileName = canonicalFileName(name)
  if (!fileName) return "Anexe um arquivo .stl ou .3mf."
  const decision = acceptProductFile({ name: fileName, bytes: size })
  if (!decision.accepted) return decision.message
  return null
}

async function prepare(supabase: SupabaseClient, ownerId: string, command: Extract<Command, { action: "prepare" }>) {
  const name = canonicalFileName(command.fileName)
  const message = refused(command.fileName, command.bytes)
  if (!name || message) return json({ error: message ?? "Anexe um arquivo .stl ou .3mf." }, 400)
  if (!await ownsProduct(supabase, command.productId)) {
    return json({ error: "Não foi possível anexar o arquivo a este produto." }, 400)
  }

  if (command.intent === "attach") {
    const key = crypto.randomUUID()
    const path = storagePath(ownerId, command.productId, key, name)
    if (!path) return json({ error: "Não foi possível anexar o arquivo a este produto." }, 400)
    return json({ path, objectKey: key, fileName: name, previousPath: null })
  }

  const current = await loadFile(supabase, command.fileId, command.productId)
  if (!current) return json({ error: "Esse arquivo não está no produto." }, 400)
  const parsed = current.storage_path.split("/")
  const key = parsed[2] ?? ""
  if (!uuidPattern.test(key) || parsed[0] !== ownerId || parsed[1] !== String(command.productId)) {
    return json({ error: "Não foi possível substituir o arquivo. Tente de novo." }, 400)
  }
  const path = storagePath(ownerId, command.productId, key, name)
  if (!path) return json({ error: "Não foi possível substituir o arquivo. Tente de novo." }, 400)
  return json({ path, objectKey: key, fileName: name, previousPath: current.storage_path })
}

async function commit(supabase: SupabaseClient, ownerId: string, command: Extract<Command, { action: "commit" }>) {
  const name = canonicalFileName(command.fileName)
  const declared = refused(command.fileName, command.bytes)
  if (!name || declared) return json({ error: declared ?? "Anexe um arquivo .stl ou .3mf." }, 400)
  const path = storagePath(ownerId, command.productId, command.objectKey, name)
  if (!path || path !== command.path) {
    return json({ error: "O arquivo não entrou. Tente de novo." }, 400)
  }
  if (!await ownsProduct(supabase, command.productId)) {
    return json({ error: "Não foi possível anexar o arquivo a este produto." }, 400)
  }

  const size = await objectByteSize(supabase, path)
  if (size == null) return json({ error: "O arquivo não entrou. Tente de novo." }, 400)
  const stored = acceptProductFile({ name, bytes: size })
  if (!stored.accepted) {
    await supabase.storage.from("product-files").remove([path])
    return json({ error: stored.message }, 400)
  }

  if (command.intent === "attach") {
    const { error } = await supabase.from("product_files").insert({
      product_id: command.productId,
      file_name: name,
      byte_size: size,
      storage_path: path,
    })
    if (error) return json({ error: "O arquivo não entrou. Tente de novo." }, 400)
    return json({ ok: true })
  }

  const current = await loadFile(supabase, command.fileId, command.productId)
  if (!current) return json({ error: "Esse arquivo não está no produto." }, 400)
  const key = current.storage_path.split("/")[2] ?? ""
  if (key !== command.objectKey) return json({ error: "Não foi possível substituir o arquivo. Tente de novo." }, 400)

  const { error } = await supabase
    .from("product_files")
    .update({ file_name: name, byte_size: size, storage_path: path })
    .eq("id", command.fileId)
    .eq("product_id", command.productId)
  if (error) return json({ error: "Não foi possível substituir o arquivo. Tente de novo." }, 400)

  if (current.storage_path !== path) {
    await supabase.storage.from("product-files").remove([current.storage_path])
  }
  return json({ ok: true })
}

async function sign(supabase: SupabaseClient, fileId: number) {
  const { data, error } = await supabase
    .from("product_files")
    .select("file_name, storage_path")
    .eq("id", fileId)
    .maybeSingle()
  if (error || !data) return json({ error: "Esse arquivo não está no produto." }, 404)

  const row = data as { file_name: string; storage_path: string }
  const signed = await supabase.storage.from("product-files").createSignedUrl(row.storage_path, 120, {
    download: row.file_name,
  })
  if (signed.error || !signed.data?.signedUrl) {
    return json({ error: "Não foi possível baixar o arquivo. Tente de novo." }, 400)
  }
  return json({ signedUrl: signed.data.signedUrl, fileName: row.file_name })
}

Deno.serve(async (req) => {
  const options = preflight(req)
  if (options) return options
  if (req.method !== "POST") return json({ error: "Entre de novo para abrir o arquivo." }, 405)

  const authorization = req.headers.get("Authorization") ?? ""
  const token = authorization.replace(/^Bearer\s+/i, "")
  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!authorization.toLowerCase().startsWith("bearer ") || !token || !url || !key) {
    return json({ error: "Entre de novo para abrir o arquivo." }, 401)
  }

  const supabase = createClient(url, key, {
    global: { headers: { Authorization: authorization } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  })
  const { data: userData, error: userError } = await supabase.auth.getUser(token)
  if (userError || !userData.user) return json({ error: "Entre de novo para abrir o arquivo." }, 401)

  let payload: unknown
  try {
    payload = await req.json()
  } catch {
    return json({ error: "Não foi possível anexar o arquivo. Tente de novo." }, 400)
  }

  const parsed = requestBody.safeParse(payload)
  if (!parsed.success) return json({ error: "Não foi possível anexar o arquivo. Tente de novo." }, 400)

  try {
    const ownerId = userData.user.id.toLowerCase()
    if (parsed.data.action === "prepare") return await prepare(supabase, ownerId, parsed.data)
    if (parsed.data.action === "commit") return await commit(supabase, ownerId, parsed.data)
    return await sign(supabase, parsed.data.fileId)
  } catch (error) {
    const message = error instanceof Error ? error.message : ""
    const status = knownErrors.includes(message) ? 400 : 500
    const fallback = "Não foi possível anexar o arquivo. Tente de novo."
    return json({ error: knownErrors.includes(message) ? message : fallback }, status)
  }
})
