"use client"

import { DownloadSimple } from "@phosphor-icons/react"
import { useState } from "react"
import { signProductFile } from "@/app/(loja)/produtos/file-actions"

export function DownloadFiles({
  files,
  compact = false,
}: {
  files: { id: number; name: string }[]
  compact?: boolean
}) {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  if (files.length === 0) return null

  async function onDownload(fileId: number) {
    if (pending) return
    setPending(true)
    setError(null)
    const signed = await signProductFile(fileId)
    if ("error" in signed) {
      setError(signed.error)
      setPending(false)
      return
    }
    try {
      const response = await fetch(signed.url)
      if (!response.ok) throw new Error("download")
      const blob = await response.blob()
      const objectUrl = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = objectUrl
      anchor.download = signed.fileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      URL.revokeObjectURL(objectUrl)
    } catch {
      setError("Não foi possível baixar o arquivo. Tente de novo.")
    }
    setPending(false)
  }

  return (
    <div className="flex flex-col gap-1">
      <ul className="flex flex-col">
        {files.map((file) => (
          <li key={file.id} className="flex min-w-0 items-center gap-1">
            <span className={`min-w-0 flex-1 truncate text-muted ${compact ? "text-[12px] leading-4" : "text-[13px]"}`} title={file.name}>
              {file.name}
            </span>
            <button
              type="button"
              className={`inline-flex shrink-0 items-center justify-center rounded-[6px] text-ink hover:bg-canvas disabled:opacity-60 ${compact ? "size-6" : "size-8"}`}
              aria-label={`Baixar ${file.name}`}
              disabled={pending}
              onClick={() => void onDownload(file.id)}
            >
              <DownloadSimple size={compact ? 14 : 16} weight="bold" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
      {error ? (
        <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {error}
        </p>
      ) : null}
    </div>
  )
}
