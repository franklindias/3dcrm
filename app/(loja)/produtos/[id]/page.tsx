import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ProductEditor } from "@/app/(loja)/produtos/editor"
import { readProductDraft } from "@/app/(loja)/produtos/read"

type PageProps = {
  params: Promise<{ id: string }>
  searchParams: Promise<{ ok?: string }>
}

const notices: Record<string, string> = {
  calculado: "Preço calculado",
  salvo: "Produto salvo",
  recalculado: "Preço recalculado",
  ajustada: "Prateleira ajustada",
  minimo: "Mínimo marcado",
  arquivado: "Produto arquivado",
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id } = await params
  const productId = Number(id)
  if (!Number.isInteger(productId) || productId <= 0) return { title: "Produto" }
  const read = await readProductDraft(productId)
  return { title: read.draft?.title ?? "Produto" }
}

export const dynamic = "force-dynamic"

export default async function Page({ params, searchParams }: PageProps) {
  const { id } = await params
  const { ok } = await searchParams
  const productId = Number(id)
  if (!Number.isInteger(productId) || productId <= 0) notFound()
  return <ProductEditor productId={productId} notice={ok ? (notices[ok] ?? null) : null} />
}
