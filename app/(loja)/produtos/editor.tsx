import Link from "next/link"
import { notFound } from "next/navigation"
import { applyCalculatorSeed, parseCalculatorSeed } from "@/app/(loja)/calculadora/query"
import {
  parseProductPart,
  parseShelfDrawer,
  productPartHref,
  productShelfCloseHref,
  type ProductDetailParams,
  type ProductPart,
} from "@/app/(loja)/produtos/query"
import { ProductForm } from "@/app/(loja)/produtos/product-form"
import { ProductFiles } from "@/app/(loja)/produtos/product-files"
import { ProductDeleteButton } from "@/app/(loja)/produtos/product-delete-form"
import { ShelfAdjustForm, ShelfMinimumForm, ShelfPanel } from "@/app/(loja)/produtos/shelf-panel"
import { RecalculateForm } from "@/app/(loja)/produtos/recalculate-form"
import { readProductDraft } from "@/app/(loja)/produtos/read"
import { Card } from "@/components/card"
import { Drawer } from "@/components/drawer"
import { InertWhenDrawer } from "@/components/drawer-lock"
import { PageHeader } from "@/components/page-header"
import { SegmentedControl } from "@/components/segmented-control"
import { StatusChip } from "@/components/status-chip"
import { onlyStrings, pageTitle, usePageBody, useRouteSearch } from "@/lib/page"

export function ProductEditor({
  productId,
  notice,
}: {
  productId: number | null
  notice: string | null
}) {
  const searchParams = useRouteSearch()
  return usePageBody(() => renderEditor(productId, notice, searchParams), [productId, notice, searchParams])
}

function sectionTabs(productId: number, params: Record<string, string | undefined>, availability: string) {
  const base: { id: ProductPart; label: string; href: string }[] = [
    { id: "composicao", label: "Composição", href: productPartHref(productId, params, "composicao") },
    { id: "preco", label: "Preço", href: productPartHref(productId, params, "preco") },
    { id: "arquivos", label: "Arquivos", href: productPartHref(productId, params, "arquivos") },
  ]
  if (availability === "for_sale") {
    base.push({
      id: "prateleira",
      label: "Prateleira",
      href: productPartHref(productId, params, "prateleira"),
    })
  }
  return base
}

async function renderEditor(
  productId: number | null,
  notice: string | null,
  raw: ReturnType<typeof useRouteSearch>,
) {
  const params = onlyStrings(raw) as ProductDetailParams
  const part = parseProductPart(params.parte)
  const shelfDrawer = part === "prateleira" ? parseShelfDrawer(params.gaveta) : null
  const read = await readProductDraft(productId)
  if (read.error) {
    return (
      <article className="enter">
        <PageHeader title="Produto" />
        <Card>
          <p role="alert" className="text-sm text-failure">
            {read.error}
          </p>
        </Card>
      </article>
    )
  }
  if (!read.draft) notFound()

  const draft =
    productId == null
      ? applyCalculatorSeed(read.draft, parseCalculatorSeed(raw))
      : read.draft
  pageTitle(draft.title)
  const detailParams: ProductDetailParams = { ok: params.ok }
  const tabs = productId != null ? sectionTabs(productId, detailParams, draft.availability) : []
  const shelfCloseHref = productId != null ? productShelfCloseHref(productId, detailParams) : "/produtos"
  const formVisible = productId == null || part === "composicao" || part === "preco"

  return (
    <>
    <InertWhenDrawer>
    <article className={draft.productId != null || formVisible ? "enter pb-24" : "enter"}>
      <p className="mb-4">
        <Link href={draft.backHref} className="text-sm text-ink underline decoration-line underline-offset-4">
          Voltar aos produtos
        </Link>
      </p>
      <PageHeader
        title={draft.title}
        filters={
          productId != null ? (
            <SegmentedControl ariaLabel="Parte do produto" activeId={part} options={tabs} />
          ) : undefined
        }
        actions={
          draft.staleCost ? <StatusChip tone="attention">{draft.staleCost}</StatusChip> : undefined
        }
      />
      {notice ? (
        <p role="status" className="mb-4 rounded-[8px] bg-[#EDF3EC] px-3 py-2 text-sm text-[#346538]">
          {notice}
        </p>
      ) : null}
      {draft.productId != null && draft.suggested && part === "composicao" ? (
        <div className="mb-4">
          <RecalculateForm productId={draft.productId} />
        </div>
      ) : null}
      {part === "composicao" || part === "preco" || productId == null ? (
        <ProductForm
          key={
            productId == null
              ? `novo:${draft.printerId}:${draft.minutes}:${draft.handlingMinutes}:${draft.filaments.map((line) => `${line.filamentId}-${line.grams}`).join(",")}:${draft.packaging.map((line) => `${line.skuId}-${line.quantity}`).join(",")}`
              : `${draft.productId}:${part}:${draft.suggested ?? ""}`
          }
          defaults={draft}
          section={productId == null ? "all" : part === "preco" ? "preco" : "composicao"}
        />
      ) : null}
      {part === "arquivos" && draft.productId != null ? (
        <Card ariaLabelledby="arquivos-titulo">
          <h2 id="arquivos-titulo" className="text-base font-medium text-ink">
            Arquivos
          </h2>
          <div className="mt-4">
            <ProductFiles productId={draft.productId} files={draft.files} />
          </div>
        </Card>
      ) : null}
      {part === "prateleira" && draft.productId != null ? (
        <Card ariaLabelledby="prateleira-card-titulo">
          <h2 id="prateleira-card-titulo" className="text-base font-medium text-ink">
            Prateleira
          </h2>
          <div className="mt-4">
            <ShelfPanel
              productId={draft.productId}
              availability={draft.availability}
              quantity={draft.shelfQuantity}
              minimum={draft.shelfMinimum}
              archived={draft.archived}
              detailParams={detailParams}
            />
          </div>
        </Card>
      ) : null}
    </article>
    </InertWhenDrawer>
    {!formVisible && draft.productId != null ? (
      <div
        role="region"
        aria-label="Ações do produto"
        className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-surface min-[720px]:left-[232px]"
      >
        <div className="flex flex-wrap items-center justify-start gap-3 px-4 py-3 min-[720px]:px-8">
          <ProductDeleteButton productId={draft.productId} availability={draft.availability} />
        </div>
      </div>
    ) : null}
    {shelfDrawer && draft.productId != null ? (
      <Drawer
        title={shelfDrawer === "ajuste" ? "Ajustar prateleira" : "Marcar mínimo"}
        closeHref={shelfCloseHref}
      >
        {shelfDrawer === "ajuste" ? (
          <ShelfAdjustForm productId={draft.productId} />
        ) : (
          <ShelfMinimumForm productId={draft.productId} minimum={draft.shelfMinimum} />
        )}
      </Drawer>
    ) : null}
    </>
  )
}