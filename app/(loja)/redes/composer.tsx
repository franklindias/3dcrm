"use client"

import { useActionState, useState, type FormEvent } from "react"
import { createBrowserClient } from "@supabase/ssr"
import { publishPost, type ActionState } from "@/app/(loja)/redes/actions"
import { publicSupabaseEnv } from "@/lib/supabase/env"

const maxBytes = 50 * 1024 * 1024

const mimeByExtension: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
}

export function Composer({
  instagramConnected,
  tiktokConnected,
}: {
  instagramConnected: boolean
  tiktokConnected: boolean
}) {
  const [state, action, pending] = useActionState<ActionState, FormData>(publishPost, null)
  const [when, setWhen] = useState<"now" | "scheduled">("now")
  const [tiktok, setTiktok] = useState(tiktokConnected)
  const [localError, setLocalError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const busy = pending || uploading
  const error = localError ?? state?.error ?? null

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setLocalError(null)
    const form = event.currentTarget
    const data = new FormData(form)
    const file = data.get("media")
    if (!(file instanceof File) || file.size === 0) {
      setLocalError("Escolha a imagem ou o vídeo da publicação.")
      return
    }
    if (file.size > maxBytes) {
      setLocalError("A mídia passa de 50 MB. Envie um arquivo menor.")
      return
    }

    const extension = file.name.split(".").pop()?.toLowerCase() ?? ""
    const mime = mimeByExtension[extension]
    if (!mime || (file.type && file.type !== mime)) {
      setLocalError("Use JPG, PNG, WebP, GIF, MP4, MOV ou WebM.")
      return
    }

    const networks = data.getAll("network")
    if (networks.length === 0) {
      setLocalError("Escolha o Instagram, o TikTok ou os dois.")
      return
    }
    if (networks.includes("tiktok") && (data.get("preview") !== "on" || data.get("consent") !== "on")) {
      setLocalError("Confirme a prévia e a autorização para publicar no TikTok.")
      return
    }
    if (data.get("when") === "scheduled" && !String(data.get("scheduledFor") ?? "")) {
      setLocalError("Escolha a data e a hora.")
      return
    }

    setUploading(true)
    const path = await uploadMedia(file, mime)
    setUploading(false)
    if (!path) {
      setLocalError("A mídia não foi enviada. Tente de novo.")
      return
    }
    data.set("mediaPath", path)
    data.delete("media")
    action(data)
  }

  return (
    <form onSubmit={onSubmit} className="mt-4 flex max-w-[720px] flex-col gap-4">
      <div className="flex flex-col gap-2">
        <label htmlFor="texto" className="text-sm text-ink">
          Texto
        </label>
        <textarea
          id="texto"
          name="content"
          required
          rows={4}
          maxLength={2200}
          className="w-full rounded-[6px] border border-line bg-surface px-3 py-2 text-base text-ink"
        />
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm text-ink">Redes</legend>
        <NetworkChoice
          name="instagram"
          label="Instagram"
          connected={instagramConnected}
          defaultChecked={instagramConnected}
        />
        <NetworkChoice
          name="tiktok"
          label="TikTok"
          connected={tiktokConnected}
          defaultChecked={tiktokConnected}
          onChange={setTiktok}
        />
      </fieldset>

      {tiktok && tiktokConnected ? (
        <fieldset className="flex flex-col gap-2">
          <legend className="text-sm text-ink">TikTok</legend>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input name="preview" type="checkbox" className="mt-1" />
            Vi a prévia e confirmo o conteúdo.
          </label>
          <label className="flex items-start gap-2 text-sm text-ink">
            <input name="consent" type="checkbox" className="mt-1" />
            Autorizo a publicação no TikTok.
          </label>
        </fieldset>
      ) : null}

      <fieldset className="flex flex-col gap-2">
        <legend className="text-sm text-ink">Quando</legend>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="radio"
            name="when"
            value="now"
            checked={when === "now"}
            onChange={() => setWhen("now")}
          />
          Agora
        </label>
        <label className="flex items-center gap-2 text-sm text-ink">
          <input
            type="radio"
            name="when"
            value="scheduled"
            checked={when === "scheduled"}
            onChange={() => setWhen("scheduled")}
          />
          Agendar
        </label>
        {when === "scheduled" ? (
          <div className="flex flex-col gap-2">
            <label htmlFor="quando" className="text-sm text-ink">
              Data e hora, horário de Brasília
            </label>
            <input id="quando" name="scheduledFor" type="datetime-local" required className="field" />
          </div>
        ) : (
          <input type="hidden" name="scheduledFor" value="" />
        )}
      </fieldset>

      <div className="flex flex-col gap-2">
        <label htmlFor="midia" className="text-sm text-ink">
          Mídia
        </label>
        <input
          id="midia"
          name="media"
          type="file"
          required
          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/quicktime,video/webm"
          className="text-sm text-ink"
        />
      </div>

      {error ? (
        <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        className="btn-primary inline-flex h-11 items-center justify-center self-start px-4 text-sm disabled:opacity-60"
        disabled={busy || (!instagramConnected && !tiktokConnected)}
        aria-busy={busy}
      >
        {uploading ? "Enviando mídia…" : pending ? "Enviando…" : when === "scheduled" ? "Agendar publicação" : "Publicar agora"}
      </button>
    </form>
  )
}

function NetworkChoice({
  name,
  label,
  connected,
  defaultChecked,
  onChange,
}: {
  name: string
  label: string
  connected: boolean
  defaultChecked: boolean
  onChange?: (checked: boolean) => void
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="flex items-center gap-2 text-sm text-ink">
        <input
          type="checkbox"
          name="network"
          value={name}
          defaultChecked={defaultChecked && connected}
          disabled={!connected}
          onChange={(event) => onChange?.(event.target.checked)}
        />
        {label}
      </label>
      {connected ? null : (
        <p className="ps-6 text-sm text-ink">Conecte o {label} para publicar nele.</p>
      )}
    </div>
  )
}

async function uploadMedia(file: File, mime: string): Promise<string | null> {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "bin"
  const safeName = `midia.${extension}`
  const path = `${crypto.randomUUID()}/${safeName}`
  const { url, key } = publicSupabaseEnv()
  const supabase = createBrowserClient(url, key)
  const { error } = await supabase.storage.from("social-media").upload(path, file, {
    contentType: mime,
    upsert: false,
  })
  if (error) return null
  return path
}
