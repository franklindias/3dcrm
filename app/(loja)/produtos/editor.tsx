import Link from "next/link"
import { notFound } from "next/navigation"
import { ProductForm } from "@/app/(loja)/produtos/product-form"
import { ShelfPanel } from "@/app/(loja)/produtos/shelf-panel"
import { RecalculateForm } from "@/app/(loja)/produtos/recalculate-form"
import { readProductDraft } from "@/app/(loja)/produtos/read"

export async function ProductEditor({
  productId,
  notice,
}: {
  productId: number | null
  notice: string | null
}) {
  const read = await readProductDraft(productId)
  if (read.error) {
    return (
      <article className="enter max-w-[720px]">
        <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-ink">Produto</h1>
        <p role="alert" className="mt-4 rounded-[6px] bg-failure-bg px-3 py-2 text-sm text-failure">
          {read.error}
        </p>
      </article>
    )
  }
  if (!read.draft) notFound()

  const { draft } = read

  return (
    <article className="enter">
      <Link href={draft.backHref} className="text-sm text-ink underline decoration-line underline-offset-4">
        Voltar aos produtos
      </Link>
      <h1 className="mt-4 font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        {draft.title}
      </h1>
      {notice ? (
        <p role="status" className="mt-4 max-w-xl rounded-[6px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {draft.staleCost ? (
        <p className="mt-4 inline-flex rounded-[6px] bg-attention-bg px-2 py-1 text-sm text-attention">{draft.staleCost}</p>
      ) : null}
      {draft.productId != null && draft.suggested ? <RecalculateForm productId={draft.productId} /> : null}
      <ProductForm
        key={`${draft.productId ?? "novo"}:${draft.suggested ?? ""}:${draft.base}:${draft.filaments.map((line) => `${line.type}/${line.color}/${line.grams}`).join("|")}:${draft.packaging.map((line) => `${line.skuId}/${line.quantity}`).join("|")}`}
        defaults={draft}
      />
      {draft.productId != null ? (
        <ShelfPanel
          productId={draft.productId}
          availability={draft.availability}
          quantity={draft.shelfQuantity}
          minimum={draft.shelfMinimum}
          archived={draft.archived}
        />
      ) : null}
    </article>
  )
}
