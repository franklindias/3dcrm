import { createClient, type SupabaseClient } from "npm:@supabase/supabase-js@2.119.0"
import { z } from "npm:zod@3.25.76"

import {
  blockedConnections,
  reuseConnections,
  snapshotsFromZernio,
  webhookSync,
  type AccountIds,
  type ConnectionKind,
  type ReusableZernioAccount,
  type ReusedConnection,
  connectionKinds,
} from "../_shared/domain.ts"
import { corsHeaders, preflight } from "../_shared/cors.ts"

const ZERNIO_ORIGIN = "https://zernio.com/api/v1"
const TIMEZONE = "America/Sao_Paulo"
const MEDIA_PATH =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[a-z0-9._-]+$/

const connectionKind = z.enum(connectionKinds)

const requestSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("connect"),
    kind: connectionKind,
    origin: z.string().min(1).max(200),
  }),
  z.object({
    action: z.literal("complete"),
    kind: connectionKind,
    accountId: z.string().min(1).max(80).optional(),
  }),
  z.object({
    action: z.literal("sync"),
  }),
  z.object({
    action: z.literal("reuse"),
  }),
  z.object({
    action: z.literal("publish"),
    content: z.string().trim().min(1).max(2200),
    networks: z.array(z.enum(["instagram", "tiktok"])).min(1).max(2),
    when: z.enum(["now", "scheduled"]),
    scheduledFor: z.string().max(25).optional(),
    mediaPath: z.string().max(180),
    tiktokConsent: z.boolean(),
  }),
])

type ListedAccount = {
  id: string
  profileId: string
  platform: string
  username: string
  displayName: string
}

type Caller = {
  client: SupabaseClient
  userId: string
}

Deno.serve(async (request) => {
  const options = preflight(request)
  if (options) return options
  if (request.method !== "POST") {
    return json({ error: "Método não aceito." }, 405)
  }

  const eventName = request.headers.get("X-Zernio-Event") ?? request.headers.get("X-Late-Event") ?? ""
  const signature = request.headers.get("X-Zernio-Signature") ?? request.headers.get("X-Late-Signature") ?? ""
  const scheduleSecret = request.headers.get("X-Zernio-Schedule")
  if (eventName || signature) {
    return await receiveWebhook(await request.text(), eventName, signature)
  }
  if (scheduleSecret !== null) return await receiveSchedule(scheduleSecret, await request.text())

  const caller = await clientForCaller(request)
  if (caller instanceof Response) return caller

  const raw = await request.text()

  let payload: unknown
  try {
    payload = raw ? JSON.parse(raw) : null
  } catch {
    return json({ error: "Não entendi o pedido." }, 400)
  }

  const parsed = requestSchema.safeParse(payload)
  if (!parsed.success) return json({ error: "Revise os dados enviados." }, 400)

  const zernioKey = Deno.env.get("ZERNIO_API_KEY") ?? ""
  if (!zernioKey) return json({ error: "Falta configurar a Zernio na função." }, 500)

  const admin = serviceClient()
  if (admin instanceof Response) return admin

  try {
    if (parsed.data.action === "connect") {
      return await connect(caller, admin, zernioKey, parsed.data.kind, parsed.data.origin)
    }
    if (parsed.data.action === "complete") {
      return await complete(caller, admin, zernioKey, parsed.data.kind, parsed.data.accountId)
    }
    if (parsed.data.action === "sync") return await syncForCaller(caller, admin, zernioKey)
    if (parsed.data.action === "reuse") return await reuse(caller, admin, zernioKey)
    return await publish(caller, admin, zernioKey, parsed.data)
  } catch (error) {
    console.error("zernio", error instanceof Error ? error.name : "error")
    return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)
  }
})

async function connect(
  caller: Caller,
  admin: SupabaseClient,
  zernioKey: string,
  kind: ConnectionKind,
  origin: string,
): Promise<Response> {
  const redirectUrl = retornoUrl(origin, kind)
  if (!redirectUrl) return json({ error: "O retorno da conexão é inválido." }, 400)

  const reusable = await fetchReusable(zernioKey)
  if (reusable instanceof Response) return reusable
  const storedProfileId = await readProfileId(caller)
  const decision = reuseConnections(reusable, storedProfileId)
  if (decision) {
    const saved = await persistReuse(admin, caller.userId, decision)
    if (saved) return saved
    if (decision.connections.some((connection) => connection.kind === kind)) {
      return json({ connected: true })
    }
  }

  const profileId = decision?.profileId ?? await ensureProfile(caller, zernioKey)
  const accounts = await loadAccountIds(caller)
  const parentId = kind === "metaads"
    ? accounts.instagram
    : kind === "tiktokads"
    ? accounts.tiktok
    : null

  if (kind === "metaads" && !parentId) {
    return json({
      error: "Conecte o Instagram antes da Meta Ads. O Instagram entra pelo Facebook para os anúncios existirem.",
    }, 400)
  }

  const path = connectPath(kind, profileId, redirectUrl, parentId)
  const result = await zernio(zernioKey, "GET", path)
  if (result.status === 401) return json({ error: "A Zernio recusou a chave da função." }, 502)
  if (!result.ok) return json({ error: "A Zernio não abriu o consentimento. Tente de novo." }, 502)

  const body = record(result.body)
  if (body.alreadyConnected === true) {
    const saved = await saveListedAccount(
      caller,
      admin,
      zernioKey,
      profileId,
      kind,
      typeof body.accountId === "string" ? body.accountId : undefined,
    )
    if (!saved) return json({ error: "A conta não apareceu na Zernio. Tente conectar de novo." }, 502)
    return json({ connected: true })
  }

  const authUrl = typeof body.authUrl === "string" ? body.authUrl : ""
  if (!authUrl.startsWith("https://") || authUrl.includes(zernioKey)) {
    return json({ error: "A Zernio não devolveu o consentimento." }, 502)
  }
  return json({ authUrl })
}

async function complete(
  caller: Caller,
  admin: SupabaseClient,
  zernioKey: string,
  kind: ConnectionKind,
  accountId: string | undefined,
): Promise<Response> {
  const profileId = await ensureProfile(caller, zernioKey)
  const saved = await saveListedAccount(caller, admin, zernioKey, profileId, kind, accountId)
  if (!saved) return json({ error: "A conta não apareceu na Zernio. Tente conectar de novo." }, 502)
  return json({ connected: true })
}

async function publish(
  caller: Caller,
  admin: SupabaseClient,
  zernioKey: string,
  input: {
    content: string
    networks: Array<"instagram" | "tiktok">
    when: "now" | "scheduled"
    scheduledFor?: string
    mediaPath: string
    tiktokConsent: boolean
  },
): Promise<Response> {
  const networks = [...new Set(input.networks)]
  const accounts = await loadAccountIds(caller)
  const blocked = blockedConnections(accounts).filter((item) =>
    networks.includes(item.kind as "instagram" | "tiktok")
  )
  if (blocked.length > 0) {
    const names = blocked.map((item) => item.label).join(" e ")
    return json({ error: `Falta conectar ${names}.` }, 400)
  }

  if (networks.includes("tiktok") && !input.tiktokConsent) {
    return json({ error: "Confirme a prévia e a autorização para publicar no TikTok." }, 400)
  }

  if (!MEDIA_PATH.test(input.mediaPath)) {
    return json({ error: "A mídia não serve. Envie a imagem ou o vídeo de novo." }, 400)
  }

  const mediaType = typeForPath(input.mediaPath)
  if (!mediaType) return json({ error: "Use imagem ou vídeo neste formato." }, 400)

  const scheduledFor = input.when === "scheduled" ? normalizeWhen(input.scheduledFor) : null
  if (input.when === "scheduled" && !scheduledFor) {
    return json({ error: "Escolha uma data futura no horário de Brasília." }, 400)
  }

  const mediaUrl = await publicMediaUrl(caller.client, input.mediaPath)
  if (!mediaUrl) return json({ error: "A mídia não chegou. Envie de novo." }, 400)

  const platforms = networks.map((network) => ({
    platform: network,
    accountId: accounts[network],
  }))

  const postBody: Record<string, unknown> = {
    content: input.content,
    mediaItems: [{ type: mediaType, url: mediaUrl }],
    platforms,
    timezone: TIMEZONE,
  }
  if (scheduledFor) {
    postBody.scheduledFor = scheduledFor.wallClock
  } else {
    postBody.publishNow = true
  }
  if (networks.includes("tiktok")) {
    postBody.tiktokSettings = {
      privacy_level: "PUBLIC_TO_EVERYONE",
      allow_comment: true,
      allow_duet: true,
      allow_stitch: true,
      content_preview_confirmed: true,
      express_consent_given: true,
    }
  }

  const result = await zernio(zernioKey, "POST", "/posts", postBody, {
    "Idempotency-Key": crypto.randomUUID(),
  })
  if (result.status === 401) return json({ error: "A Zernio recusou a chave da função." }, 502)

  const post = record(record(result.body).post)
  const zernioPostId = typeof post._id === "string" ? post._id : ""
  if (!zernioPostId || (result.status !== 200 && result.status !== 201 && result.status !== 202 && result.status !== 207)) {
    return json({
      error: "A Zernio recusou a publicação. Confira se a rede está conectada.",
    }, 502)
  }

  const status = postStatus(typeof post.status === "string" ? post.status : "", input.when)
  const inserted = await admin.from("social_posts").insert({
    owner_id: caller.userId,
    body: input.content,
    networks,
    media_path: input.mediaPath,
    scheduled_for: scheduledFor ? scheduledFor.iso : null,
    status,
    zernio_post_id: zernioPostId,
  })
  if (inserted.error) {
    console.error("social_posts", inserted.error.code)
    return json({ error: "A publicação saiu na Zernio, mas não ficou registrada. Recarregue a tela." }, 500)
  }

  if (status === "failed") {
    return json({ error: "A Zernio recusou a publicação. Confira se a rede está conectada." }, 502)
  }
  return json({ status })
}

function connectPath(
  kind: ConnectionKind,
  profileId: string,
  redirectUrl: string,
  parentId: string | null,
): string {
  const query = new URLSearchParams({
    profileId,
    redirect_url: redirectUrl,
  })
  if (kind === "instagram") {
    query.set("loginMethod", "facebook_login")
    query.set("scopes", "posting,analytics,ads")
    return `/connect/instagram?${query}`
  }
  if (kind === "tiktok") {
    query.set("scopes", "posting,analytics")
    return `/connect/tiktok?${query}`
  }
  if (parentId) query.set("accountId", parentId)
  if (kind === "metaads") return `/connect/instagram/ads?${query}`
  return `/connect/tiktok/ads?${query}`
}

async function ensureProfile(caller: Caller, zernioKey: string): Promise<string> {
  const current = await readProfileId(caller)
  if (current) return current

  const listed = await zernio(zernioKey, "GET", "/profiles?externalId=3dcrm&limit=1")
  let profileId = firstProfileId(listed.body)
  if (!profileId) {
    const created = await zernio(
      zernioKey,
      "POST",
      "/profiles",
      { name: "3D CRM", timezone: TIMEZONE, externalId: "3dcrm" },
      { "Idempotency-Key": "shop-3dcrm" },
    )
    profileId = firstProfileId(created.body) ?? existingProfileId(created.body)
  }
  if (!profileId) throw new Error("profile")

  const existing = await caller.client
    .from("shop_settings")
    .select("id")
    .eq("owner_id", caller.userId)
    .maybeSingle()
  if (existing.error) {
    console.error("shop_settings", existing.error.code)
    throw new Error("shop_settings")
  }

  const saved = existing.data
    ? await caller.client
      .from("shop_settings")
      .update({ zernio_profile_id: profileId })
      .eq("id", existing.data.id)
    : await caller.client.from("shop_settings").insert({
      owner_id: caller.userId,
      zernio_profile_id: profileId,
    })
  if (saved.error) {
    console.error("shop_settings", saved.error.code)
    throw new Error("shop_settings")
  }
  return profileId
}

async function readProfileId(caller: Caller): Promise<string | null> {
  const { data, error } = await caller.client
    .from("shop_settings")
    .select("zernio_profile_id")
    .eq("owner_id", caller.userId)
    .maybeSingle()
  if (error) {
    console.error("shop_settings_read", error.code)
    throw new Error("shop_settings")
  }
  return typeof data?.zernio_profile_id === "string" && data.zernio_profile_id
    ? data.zernio_profile_id
    : null
}

async function loadAccountIds(caller: Caller): Promise<AccountIds> {
  const { data, error } = await caller.client.from("social_accounts").select("kind, zernio_account_id")
  if (error) {
    console.error("social_accounts_read", error.code)
    throw new Error("social_accounts")
  }
  const ids: AccountIds = { instagram: null, tiktok: null, metaads: null, tiktokads: null }
  for (const row of data ?? []) {
    const kind = row.kind
    if (typeof kind === "string" && kind in ids && typeof row.zernio_account_id === "string") {
      ids[kind as ConnectionKind] = row.zernio_account_id
    }
  }
  return ids
}

async function saveListedAccount(
  caller: Caller,
  admin: SupabaseClient,
  zernioKey: string,
  profileId: string,
  kind: ConnectionKind,
  accountId: string | undefined,
): Promise<boolean> {
  const listed = await zernio(
    zernioKey,
    "GET",
    `/accounts?profileId=${encodeURIComponent(profileId)}&platform=${kind}`,
  )
  if (!listed.ok) return false
  const accounts = listedAccounts(listed.body)
  const chosen = accountId
    ? accounts.find((account) => account.id === accountId) ?? (accounts.length === 1 ? accounts[0] : undefined)
    : accounts.length === 1
    ? accounts[0]
    : undefined
  if (!chosen) return false
  const displayName = chosen.displayName || chosen.username || kind
  const saved = await admin.from("social_accounts").upsert(
    {
      owner_id: caller.userId,
      kind,
      zernio_account_id: chosen.id,
      display_name: displayName,
      connected_at: new Date().toISOString(),
    },
    { onConflict: "owner_id,kind" },
  )
  if (saved.error) {
    console.error("social_accounts", saved.error.code)
    return false
  }
  return true
}

async function publicMediaUrl(userClient: SupabaseClient, mediaPath: string): Promise<string | null> {
  const slash = mediaPath.indexOf("/")
  const folder = mediaPath.slice(0, slash)
  const fileName = mediaPath.slice(slash + 1)
  const listed = await userClient.storage.from("social-media").list(folder, { limit: 100 })
  if (listed.error || !listed.data?.some((item) => item.name === fileName)) return null
  const { data } = userClient.storage.from("social-media").getPublicUrl(mediaPath)
  if (!data.publicUrl.startsWith("https://")) return null
  return data.publicUrl
}

function retornoUrl(origin: string, kind: ConnectionKind): string | null {
  let url: URL
  try {
    url = new URL(origin)
  } catch {
    return null
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null
  if (url.username || url.password) return null
  if (url.pathname !== "/" && url.pathname !== "") return null
  url.pathname = "/redes/retorno"
  url.search = ""
  url.hash = ""
  url.searchParams.set("alvo", kind)
  return url.toString()
}

function normalizeWhen(value: string | undefined): { wallClock: string; iso: string } | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value)) return null
  const wallClock = value.length === 16 ? `${value}:00` : value
  const instant = new Date(`${wallClock}-03:00`)
  if (Number.isNaN(instant.getTime()) || instant.getTime() <= Date.now() + 60_000) return null
  return { wallClock, iso: instant.toISOString() }
}

function typeForPath(path: string): "image" | "video" | "gif" | null {
  const extension = path.split(".").pop()
  if (extension === "jpg" || extension === "jpeg" || extension === "png" || extension === "webp") {
    return "image"
  }
  if (extension === "mp4" || extension === "mov" || extension === "webm") return "video"
  if (extension === "gif") return "gif"
  return null
}

function postStatus(status: string, when: "now" | "scheduled"): "scheduled" | "published" | "partial" | "failed" {
  if (status === "scheduled" || status === "published" || status === "partial" || status === "failed") {
    return status
  }
  return when === "scheduled" ? "scheduled" : "published"
}

async function zernio(
  key: string,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  extraHeaders?: HeadersInit,
): Promise<{ ok: boolean; status: number; body: unknown }> {
  const headers = new Headers(extraHeaders)
  headers.set("Authorization", `Bearer ${key}`)
  headers.set("Accept", "application/json")
  if (body) headers.set("Content-Type", "application/json")
  const response = await fetch(`${ZERNIO_ORIGIN}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
  })
  const text = await response.text()
  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text)
    } catch {
      parsed = null
    }
  }
  if (!response.ok) {
    const code = record(parsed).code
    console.error("zernio_http", response.status, typeof code === "string" ? code : "")
  }
  return { ok: response.ok, status: response.status, body: parsed }
}

function listedAccounts(body: unknown): ListedAccount[] {
  const accounts = record(body).accounts
  if (!Array.isArray(accounts)) return []
  return accounts.flatMap((item) => {
    const row = record(item)
    const id = typeof row._id === "string" ? row._id : ""
    if (!id) return []
    return [{
      id,
      profileId: profileIdOf(row.profileId),
      platform: typeof row.platform === "string" ? row.platform : "",
      username: typeof row.username === "string" ? row.username : "",
      displayName: typeof row.displayName === "string" ? row.displayName : "",
    }]
  })
}

function profileIdOf(value: unknown): string {
  if (typeof value === "string") return value
  const row = record(value)
  if (typeof row._id === "string") return row._id
  return typeof row.id === "string" ? row.id : ""
}

async function fetchReusable(zernioKey: string): Promise<ReusableZernioAccount[] | Response> {
  const listed = await zernio(
    zernioKey,
    "GET",
    "/accounts?status=connected&includeOverLimit=true&page=1&limit=100",
  )
  if (listed.status === 401) return json({ error: "A Zernio recusou a chave da função." }, 502)
  if (!listed.ok) return json({ error: "A Zernio não listou as contas. Tente de novo." }, 502)
  return listedAccounts(listed.body)
}

async function reuse(caller: Caller, admin: SupabaseClient, zernioKey: string): Promise<Response> {
  const reusable = await fetchReusable(zernioKey)
  if (reusable instanceof Response) return reusable
  const decision = reuseConnections(reusable, await readProfileId(caller))
  if (!decision) return json({ error: "Nenhuma conta já conectada apareceu na Zernio." }, 502)
  const saved = await persistReuse(admin, caller.userId, decision)
  if (saved) return saved
  return json({ connected: true, stored: decision.connections.length })
}

async function persistReuse(
  admin: SupabaseClient,
  ownerId: string,
  decision: { profileId: string; connections: ReusedConnection[] },
): Promise<Response | null> {
  const profile = await admin
    .from("shop_settings")
    .update({ zernio_profile_id: decision.profileId })
    .eq("owner_id", ownerId)
    .select("id")
  if (profile.error) {
    console.error("shop_settings", profile.error.code)
    return json({ error: "A conta não ficou registrada. Recarregue a tela." }, 500)
  }
  if (!profile.data?.length) {
    const inserted = await admin.from("shop_settings").insert({
      owner_id: ownerId,
      zernio_profile_id: decision.profileId,
    })
    if (inserted.error) {
      console.error("shop_settings", inserted.error.code)
      return json({ error: "A conta não ficou registrada. Recarregue a tela." }, 500)
    }
  }

  for (const connection of decision.connections) {
    const saved = await admin.from("social_accounts").upsert(
      {
        owner_id: ownerId,
        kind: connection.kind,
        zernio_account_id: connection.accountId,
        display_name: connection.displayName,
        connected_at: new Date().toISOString(),
      },
      { onConflict: "owner_id,kind" },
    )
    if (saved.error) {
      console.error("social_accounts", saved.error.code)
      return json({ error: "A conta não ficou registrada. Recarregue a tela." }, 500)
    }
  }
  return null
}

function firstProfileId(body: unknown): string | null {
  const row = record(body)
  const profile = record(row.profile)
  if (typeof profile._id === "string") return profile._id
  const profiles = row.profiles
  if (!Array.isArray(profiles) || profiles.length === 0) return null
  const first = record(profiles[0])
  return typeof first._id === "string" ? first._id : null
}

function existingProfileId(body: unknown): string | null {
  const details = record(record(body).details)
  return typeof details.existingProfileId === "string" ? details.existingProfileId : null
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" ? value as Record<string, unknown> : {}
}

async function clientForCaller(request: Request): Promise<Caller | Response> {
  const header = request.headers.get("Authorization") ?? ""
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : ""
  if (!token) return json({ error: "Entre de novo para continuar." }, 401)

  const url = Deno.env.get("SUPABASE_URL")
  const key = publishableKey()
  if (!url || !key) return json({ error: "A função não está configurada." }, 500)

  const userClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { Authorization: `Bearer ${token}` } },
  })
  const { data, error } = await userClient.auth.getUser(token)
  if (error || !data.user) return json({ error: "Entre de novo para continuar." }, 401)
  return { client: userClient, userId: data.user.id }
}

function serviceClient(): SupabaseClient | Response {
  const url = Deno.env.get("SUPABASE_URL")
  const key = secretKey()
  if (!url || !key) return json({ error: "A função não está configurada." }, 500)
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

function publishableKey(): string | undefined {
  return namedKey("SUPABASE_PUBLISHABLE_KEYS") ?? envKey("SUPABASE_ANON_KEY")
}

function secretKey(): string | undefined {
  return namedKey("SUPABASE_SECRET_KEYS") ?? envKey("SUPABASE_SERVICE_ROLE_KEY")
}

function namedKey(name: string): string | undefined {
  const raw = envKey(name)
  if (!raw) return undefined
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return typeof parsed.default === "string" && parsed.default ? parsed.default : undefined
  } catch {
    return undefined
  }
}

function envKey(name: string): string | undefined {
  const value = Deno.env.get(name)
  return value && value.length > 0 ? value : undefined
}

function json(
  body: {
    error?: string
    authUrl?: string
    connected?: boolean
    status?: string
    stored?: number
    accepted?: boolean
  },
  status = 200,
): Response {
  return Response.json(body, { status, headers: corsHeaders })
}

async function receiveSchedule(given: string, raw: string): Promise<Response> {
  const secret = Deno.env.get("ZERNIO_SYNC_SECRET") ?? ""
  if (!secret || !(await secretMatches(secret, given))) {
    return json({ error: "Assinatura recusada." }, 401)
  }

  const zernioKey = Deno.env.get("ZERNIO_API_KEY") ?? ""
  if (!zernioKey) return json({ error: "Falta configurar a Zernio na função." }, 500)

  const admin = serviceClient()
  if (admin instanceof Response) return admin

  let action = ""
  try {
    const parsed = raw ? JSON.parse(raw) : null
    action = typeof record(parsed).action === "string" ? record(parsed).action as string : ""
  } catch {
    action = ""
  }

  try {
    if (action === "reuse") return await reuseShop(admin, zernioKey)
    return await syncShop(admin, zernioKey)
  } catch (error) {
    console.error("zernio_schedule", error instanceof Error ? error.name : "error")
    return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)
  }
}

async function reuseShop(admin: SupabaseClient, zernioKey: string): Promise<Response> {
  const reusable = await fetchReusable(zernioKey)
  if (reusable instanceof Response) return reusable

  const { data, error } = await admin.from("shop_settings").select("owner_id, zernio_profile_id")
  if (error) return json({ error: "A conta não ficou registrada. Recarregue a tela." }, 500)

  let stored = 0
  for (const shop of data ?? []) {
    const ownerId = shop.owner_id
    const profileId = typeof shop.zernio_profile_id === "string" ? shop.zernio_profile_id : null
    if (typeof ownerId !== "string") continue
    const decision = reuseConnections(reusable, profileId)
    if (!decision) continue
    const saved = await persistReuse(admin, ownerId, decision)
    if (saved) return saved
    stored += decision.connections.length
  }
  if (stored === 0) return json({ error: "Nenhuma conta já conectada apareceu na Zernio." }, 502)
  return json({ connected: true, stored })
}

async function syncShop(admin: SupabaseClient, zernioKey: string): Promise<Response> {
  const { data, error } = await admin
    .from("shop_settings")
    .select("owner_id, zernio_profile_id")
    .not("zernio_profile_id", "is", null)
  if (error) return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)

  let stored = 0
  for (const shop of data ?? []) {
    const ownerId = shop.owner_id
    const profileId = shop.zernio_profile_id
    if (typeof ownerId !== "string" || typeof profileId !== "string" || !profileId.trim()) continue
    const accounts = await accountIdsForOwner(admin, ownerId)
    const result = await syncStoredMetrics(admin, zernioKey, ownerId, profileId, accounts, "all")
    if (!result.ok) return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)
    stored += result.stored
  }
  return json({ stored })
}

async function secretMatches(secret: string, given: string): Promise<boolean> {
  if (!given) return false
  const encoder = new TextEncoder()
  const [expected, actual] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(secret)),
    crypto.subtle.digest("SHA-256", encoder.encode(given)),
  ])
  const left = new Uint8Array(expected)
  const right = new Uint8Array(actual)
  let diff = 0
  for (let index = 0; index < left.length; index += 1) diff |= left[index] ^ right[index]
  return diff === 0
}

async function receiveWebhook(raw: string, eventName: string, signature: string): Promise<Response> {
  const secret = Deno.env.get("ZERNIO_WEBHOOK_SECRET") ?? ""
  if (!secret || !(await signatureMatches(secret, raw, signature))) {
    return json({ error: "Assinatura recusada." }, 401)
  }

  let payload: unknown
  try {
    payload = JSON.parse(raw)
  } catch {
    return json({ error: "Não entendi o pedido." }, 400)
  }

  const body = record(payload)
  const event = typeof body.event === "string" ? body.event : eventName
  const scope = webhookSync(event, body.test === true)
  if (!scope) return json({ accepted: true })

  const profileId = typeof record(body.account).profileId === "string"
    ? record(body.account).profileId as string
    : ""
  if (!profileId) return json({ accepted: true })

  const zernioKey = Deno.env.get("ZERNIO_API_KEY") ?? ""
  if (!zernioKey) return json({ error: "Falta configurar a Zernio na função." }, 500)

  const admin = serviceClient()
  if (admin instanceof Response) return admin

  const shop = await admin
    .from("shop_settings")
    .select("owner_id")
    .eq("zernio_profile_id", profileId)
    .maybeSingle()
  if (shop.error || typeof shop.data?.owner_id !== "string") return json({ accepted: true })

  const accounts = await accountIdsForOwner(admin, shop.data.owner_id)
  const work = syncStoredMetrics(admin, zernioKey, shop.data.owner_id, profileId, accounts, scope)
  const runtime = (globalThis as {
    EdgeRuntime?: { waitUntil(promise: Promise<unknown>): void }
  }).EdgeRuntime
  if (runtime) {
    runtime.waitUntil(work.then((result) => {
      if (!result.ok) console.error("metric_sync", "failed")
    }))
    return json({ accepted: true })
  }

  const result = await work
  if (!result.ok) return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)
  return json({ accepted: true, stored: result.stored })
}

async function syncForCaller(
  caller: Caller,
  admin: SupabaseClient,
  zernioKey: string,
): Promise<Response> {
  const profileId = await readProfileId(caller)
  if (!profileId) return json({ stored: 0 })
  const accounts = await loadAccountIds(caller)
  const result = await syncStoredMetrics(admin, zernioKey, caller.userId, profileId, accounts, "all")
  if (!result.ok) return json({ error: "A Zernio não respondeu. Tente de novo." }, 502)
  return json({ stored: result.stored })
}

async function syncStoredMetrics(
  admin: SupabaseClient,
  zernioKey: string,
  ownerId: string,
  profileId: string,
  accounts: AccountIds,
  scope: "all" | "posts" | "ads",
): Promise<{ ok: boolean; stored: number }> {
  const to = saoPauloDay(0)
  const from = saoPauloDay(-29)
  let dashboard: unknown = null
  const ads: unknown[] = []
  const attempts: boolean[] = []

  if (scope !== "ads") {
    const result = await zernio(
      zernioKey,
      "GET",
      `/analytics/dashboard?${new URLSearchParams({
        profileId,
        fromDate: from,
        toDate: to,
        topPosts: "5",
        recentPosts: "10",
      })}`,
    )
    attempts.push(result.ok)
    if (result.ok) dashboard = result.body
  }

  if (scope !== "posts") {
    const adAccounts = [accounts.metaads, accounts.tiktokads].filter((id): id is string =>
      Boolean(id && id.trim())
    )
    for (const accountId of adAccounts) {
      const result = await zernio(
        zernioKey,
        "GET",
        `/ads?${new URLSearchParams({
          profileId,
          accountId,
          source: "all",
          limit: "20",
        })}`,
      )
      attempts.push(result.ok)
      if (!result.ok) continue
      const rows = record(result.body).ads
      if (Array.isArray(rows)) ads.push(...rows)
    }
  }

  if (attempts.length > 0 && attempts.every((ok) => !ok)) return { ok: false, stored: 0 }

  const drafts = snapshotsFromZernio({
    accounts,
    dashboard,
    ads: scope === "posts" ? null : { ads },
  })
  if (drafts.length === 0) return { ok: true, stored: 0 }

  const saved = await admin.from("metric_snapshots").upsert(
    drafts.map((draft) => ({
      owner_id: ownerId,
      kind: draft.kind,
      account_kind: draft.accountKind,
      external_id: draft.externalId,
      label: draft.label,
      reach: draft.reach,
      engagement: draft.engagement,
      followers: draft.followers,
      spend_centavos: draft.spendCents,
      results: draft.results,
      measured_at: new Date().toISOString(),
    })),
    { onConflict: "owner_id,kind,external_id" },
  )
  if (saved.error) {
    console.error("metric_snapshots", saved.error.code)
    return { ok: false, stored: 0 }
  }
  return { ok: true, stored: drafts.length }
}

async function accountIdsForOwner(admin: SupabaseClient, ownerId: string): Promise<AccountIds> {
  const { data, error } = await admin
    .from("social_accounts")
    .select("kind, zernio_account_id")
    .eq("owner_id", ownerId)
  if (error) {
    console.error("social_accounts_owner", error.code)
    throw new Error("social_accounts")
  }
  const ids: AccountIds = { instagram: null, tiktok: null, metaads: null, tiktokads: null }
  for (const row of data ?? []) {
    const kind = row.kind
    if (typeof kind === "string" && kind in ids && typeof row.zernio_account_id === "string") {
      ids[kind as ConnectionKind] = row.zernio_account_id
    }
  }
  return ids
}

function saoPauloDay(offsetDays: number): string {
  const instant = new Date(Date.now() + offsetDays * 86_400_000)
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(instant)
}

async function signatureMatches(secret: string, raw: string, signature: string): Promise<boolean> {
  const given = signature.trim().toLowerCase()
  if (!/^[0-9a-f]{64}$/.test(given)) return false
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  )
  const mac = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(raw))
  const expected = [...new Uint8Array(mac)].map((byte) => byte.toString(16).padStart(2, "0")).join("")
  let diff = 0
  for (let index = 0; index < expected.length; index++) {
    diff |= expected.charCodeAt(index) ^ given.charCodeAt(index)
  }
  return diff === 0
}
