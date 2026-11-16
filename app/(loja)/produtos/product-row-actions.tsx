"use client"

import { productDeleteConfirm } from "@/app/(loja)/produtos/product-delete-form"
import { RowMenu } from "@/components/row-menu"

export function ProductRowActions({
  productId,
  name,
}: {
  productId: number
  name: string
}) {
  return (
    <RowMenu
      label={`Ações de ${name}`}
      items={[
        { label: "Editar", href: `/produtos/${productId}` },
        {
          label: "Remover",
          destructive: true,
          confirm: productDeleteConfirm(productId, name),
        },
      ]}
    />
  )
}
