"use client"

import { useState } from "react"
import { deleteProductAction } from "@/app/(loja)/produtos/shelf-actions"
import { ConfirmDialog, type RowMenuConfirm } from "@/components/row-menu"

function deleteConfirm(
  productId: number,
  availability: "for_sale" | "made_to_order",
): RowMenuConfirm {
  return {
    title: "Apagar este produto?",
    description: `Só dá para apagar sem pedido, orçamento ou reposição${
      availability === "for_sale" ? ", e com a prateleira em zero" : ""
    }. Com histórico, arquive. Isso não dá para desfazer.`,
    confirmLabel: "Apagar produto",
    pendingLabel: "Apagando…",
    action: deleteProductAction,
    fields: [{ name: "product_id", value: String(productId) }],
  }
}

export function ProductDeleteButton({
  productId,
  availability,
}: {
  productId: number
  availability: "for_sale" | "made_to_order"
}) {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button
        type="button"
        className="inline-flex h-11 items-center justify-center rounded-[6px] border border-line bg-surface px-4 text-sm text-failure"
        onClick={() => setOpen(true)}
      >
        Apagar produto
      </button>
      {open ? (
        <ConfirmDialog
          confirm={deleteConfirm(productId, availability)}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

export function productDeleteConfirm(
  productId: number,
  name: string,
): RowMenuConfirm {
  return {
    title: `Apagar ${name}?`,
    description:
      "Só dá para apagar sem pedido, orçamento ou reposição, e com a prateleira em zero. Com histórico, arquive. Isso não dá para desfazer.",
    confirmLabel: "Apagar produto",
    pendingLabel: "Apagando…",
    action: deleteProductAction,
    fields: [{ name: "product_id", value: String(productId) }],
  }
}
