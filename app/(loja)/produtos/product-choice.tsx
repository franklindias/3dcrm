"use client"

import { useState } from "react"
import Link from "next/link"
import type { CatalogItem } from "@/app/(loja)/produtos/read"

export function ProductChoice({
  items,
  caption,
}: {
  items: CatalogItem[]
  caption: string
}) {
  const [chosenId, setChosenId] = useState<number | null>(null)
  const chosen = items.find((item) => item.id === chosenId) ?? null

  return (
    <>
      <div className="mt-6 overflow-x-auto">
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="text-muted">
              <th scope="col" className="border-b border-line py-2 text-left font-normal">
                Nome
              </th>
              <th scope="col" className="border-b border-line py-2 text-right font-normal">
                Preço sugerido
              </th>
              <th scope="col" className="border-b border-line py-2 text-right font-normal">
                Preço base
              </th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.id}>
                <td className="border-b border-line py-3 text-ink">
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="radio"
                      name="produto-escolhido"
                      checked={chosenId === item.id}
                      onChange={() => setChosenId(item.id)}
                      aria-label={`Escolher ${item.name}`}
                      className="size-4 accent-ink"
                    />
                    <Link href={`/produtos/${item.id}`} className="underline decoration-line underline-offset-4">
                      {item.name}
                    </Link>
                    {item.archived ? (
                      <span className="rounded-[6px] bg-attention-bg px-2 py-1 text-attention">Arquivado</span>
                    ) : null}
                    {item.staleCost ? (
                      <span className="rounded-[6px] bg-attention-bg px-2 py-1 text-attention">{item.staleCost}</span>
                    ) : null}
                  </div>
                </td>
                <td className="border-b border-line py-3 text-right font-mono text-ink">
                  {item.suggested ?? "Sem cálculo"}
                </td>
                <td className="border-b border-line py-3 text-right font-mono text-ink">{item.base ?? "Sem cálculo"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p role="status" className="mt-4 flex flex-wrap items-center gap-3 text-sm text-ink">
        {chosen ? (
          <>
            <span>{chosen.name} escolhido.</span>
            {chosen.staleCost ? (
              <span className="rounded-[6px] bg-attention-bg px-2 py-1 text-attention">{chosen.staleCost}</span>
            ) : null}
          </>
        ) : (
          <span className="text-muted">Escolha um produto da lista.</span>
        )}
      </p>
    </>
  )
}
