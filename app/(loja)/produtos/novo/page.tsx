import type { Metadata } from "next"
import { ProductEditor } from "@/app/(loja)/produtos/editor"

export const metadata: Metadata = {
  title: "Novo produto",
}

export const dynamic = "force-dynamic"

export default function Page() {
  return <ProductEditor productId={null} notice={null} />
}
