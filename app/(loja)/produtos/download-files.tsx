"use client"

import { useState } from "react"
import { signProductFile } from "@/app/(loja)/produtos/file-actions"

export function DownloadFiles({ files }: { files: { id: number; name: string }[] }) {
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
    <div className="flex flex-col gap-2">
      <ul className="flex flex-col gap-2">
        {files.map((file) => (
          <li key={file.id} className="flex flex-wrap items-center gap-3">
            <span className="text-sm text-ink">{file.name}</span>
            <button
              type="button"
              className="inline-flex min-h-11 items-center text-sm text-ink underline decoration-line underline-offset-4 disabled:opacity-60"
              disabled={pending}
              onClick={() => void onDownload(file.id)}
            >
              Baixar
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
