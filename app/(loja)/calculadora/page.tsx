import { CalculatorForm } from "@/app/(loja)/calculadora/calculator-form"
import { readProductDraft } from "@/app/(loja)/produtos/read"
import { Card } from "@/components/card"
import { PageHeader } from "@/components/page-header"
import { pageTitle, usePageBody } from "@/lib/page"
import { sections } from "@/lib/sections"

const section = sections.find((item) => item.href === "/calculadora") ?? sections[0]

function CalculatorSkeleton() {
  return (
    <div aria-busy="true" className="grid gap-8 min-[1280px]:grid-cols-[minmax(0,720px)_minmax(18rem,1fr)]">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <div className="flex max-w-[720px] flex-col gap-4">
        <div className="skeleton h-11 w-56" />
        <div className="skeleton h-28 w-full" />
        <div className="skeleton h-11 w-full" />
      </div>
      <div className="skeleton h-64 w-full" />
    </div>
  )
}

export default function Page() {
  return usePageBody(() => renderPage(), [], <CalculatorSkeleton />)
}

async function renderPage() {
  pageTitle(section.label)
  const read = await readProductDraft(null)
  if (read.error || !read.draft) {
    return (
      <article className="enter">
        <PageHeader title={section.label} />
        <Card>
          <p role="alert" className="text-sm text-failure">
            {read.error ?? "Não foi possível abrir a calculadora. Recarregue a página."}
          </p>
        </Card>
      </article>
    )
  }

  const { draft } = read
  return (
    <article className="enter">
      <PageHeader title={section.label} />
      <p className="-mt-2 mb-6 max-w-[40rem] text-sm text-muted">
        Simule custo e preço sugerido sem cadastrar. Depois, leve os valores para um produto novo.
      </p>
      <CalculatorForm
        filamentOptions={draft.filamentOptions}
        printers={draft.printers}
        skus={draft.skus}
        ratesLabel={draft.ratesLabel}
      />
    </article>
  )
}
