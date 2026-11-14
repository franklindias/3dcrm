"use client"

import { useRouter } from "next/navigation"
import { useState } from "react"
import { createBrowserClient } from "@supabase/ssr"
import {
  commitProductFile,
  prepareProductFile,
  signProductFile,
} from "@/app/(loja)/produtos/file-actions"
import type { ProductFileItem } from "@/app/(loja)/produtos/read"
import { publicSupabaseEnv } from "@/lib/supabase/env"

function browserClient() {
  const { url, key } = publicSupabaseEnv()
  return createBrowserClient(url, key)
}

async function uploadObject(path: string, file: File, upsert: boolean): Promise<string | null> {
  const { error } = await browserClient().storage.from("product-files").upload(path, file, {
    upsert,
    contentType: "application/octet-stream",
  })
  if (error) return "O arquivo não entrou. Tente de novo."
  return null
}

async function removeObject(path: string): Promise<void> {
  await browserClient().storage.from("product-files").remove([path])
}

export function ProductFiles({
  productId,
  files,
}: {
  productId: number | null
  files: ProductFileItem[]
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  async function onAttach(list: File[]) {
    if (list.length === 0 || productId == null || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    let attached = false
    for (const file of list) {
      const prepared = await prepareProductFile({
        intent: "attach",
        productId,
        fileId: null,
        fileName: file.name,
        bytes: file.size,
      })
      if ("error" in prepared) {
        setError(prepared.error)
        break
      }
      const uploadError = await uploadObject(prepared.path, file, false)
      if (uploadError) {
        await removeObject(prepared.path)
        setError(uploadError)
        break
      }
      const committed = await commitProductFile({
        intent: "attach",
        productId,
        fileId: null,
        objectKey: prepared.objectKey,
        path: prepared.path,
        fileName: prepared.fileName,
        bytes: file.size,
      })
      if ("error" in committed) {
        await removeObject(prepared.path)
        setError(committed.error)
        break
      }
      attached = true
    }
    if (attached) setNotice("Arquivo anexado")
    setPending(false)
    router.refresh()
  }

  async function onReplace(fileId: number, file: File | null) {
    if (!file || productId == null || pending) return
    setPending(true)
    setError(null)
    setNotice(null)
    const prepared = await prepareProductFile({
      intent: "replace",
      productId,
      fileId,
      fileName: file.name,
      bytes: file.size,
    })
    if ("error" in prepared) {
      setError(prepared.error)
      setPending(false)
      return
    }
    const uploadError = await uploadObject(prepared.path, file, true)
    if (uploadError) {
      if (prepared.previousPath !== prepared.path) await removeObject(prepared.path)
      setError(uploadError)
      setPending(false)
      return
    }
    const committed = await commitProductFile({
      intent: "replace",
      productId,
      fileId,
      objectKey: prepared.objectKey,
      path: prepared.path,
      fileName: prepared.fileName,
      bytes: file.size,
    })
    if ("error" in committed) {
      if (prepared.previousPath !== prepared.path) await removeObject(prepared.path)
      setError(committed.error)
      setPending(false)
      return
    }
    setNotice("Arquivo substituído")
    setPending(false)
    router.refresh()
  }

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
    <section aria-labelledby="arquivos-titulo" className="flex flex-col gap-4">
      <h2 id="arquivos-titulo" className="text-base text-ink">
        Arquivos
      </h2>
      {productId == null ? (
        <p className="text-sm text-muted">Salve o produto para anexar o arquivo.</p>
      ) : (
        <>
          {error ? (
            <p role="alert" className="rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
              {error}
            </p>
          ) : null}
          {notice ? (
            <p role="status" className="rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
              {notice}
            </p>
          ) : null}
          {files.length === 0 ? (
            <p className="text-sm text-muted">Nenhum arquivo ainda. Anexe um .stl ou .3mf.</p>
          ) : (
            <ul className="flex flex-col gap-4">
              {files.map((file) => (
                <li key={file.id} className="flex flex-col gap-2 border-t border-line pt-4">
                  <p className="text-sm text-ink">{file.name}</p>
                  <p className="font-mono text-sm text-muted">{file.size}</p>
                  <div className="flex flex-wrap gap-4">
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center text-sm text-ink underline decoration-line underline-offset-4 disabled:opacity-60"
                      disabled={pending}
                      onClick={() => void onDownload(file.id)}
                    >
                      Baixar
                    </button>
                    <label className="inline-flex min-h-11 cursor-pointer items-center text-sm text-ink underline decoration-line underline-offset-4 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--ink)]">
                      Trocar
                      <input
                        type="file"
                        accept=".stl,.3mf"
                        className="sr-only"
                        disabled={pending}
                        aria-label={`Trocar ${file.name}`}
                        onChange={(event) => {
                          const chosen = event.target.files?.[0] ?? null
                          event.target.value = ""
                          void onReplace(file.id, chosen)
                        }}
                      />
                    </label>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <label className="btn-primary inline-flex h-11 cursor-pointer items-center self-start px-4 text-sm focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--ink)]">
            {pending ? "Enviando…" : "Anexar arquivo"}
            <input
              type="file"
              accept=".stl,.3mf"
              multiple
              className="sr-only"
              disabled={pending}
              aria-label="Anexar arquivo"
              onChange={(event) => {
                const chosen = Array.from(event.target.files ?? [])
                event.target.value = ""
                void onAttach(chosen)
              }}
            />
          </label>
        </>
      )}
    </section>
  )
}
