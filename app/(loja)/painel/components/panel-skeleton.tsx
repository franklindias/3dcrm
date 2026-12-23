export function PanelSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="flex flex-col gap-4">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <div className="mb-2 flex flex-col gap-3 min-[720px]:flex-row min-[720px]:items-center min-[720px]:justify-between">
        <div className="flex flex-col gap-3">
          <div className="skeleton h-8 w-40" />
          <div className="flex gap-2">
            <div className="skeleton h-10 w-52" />
            <div className="skeleton h-10 w-56" />
          </div>
        </div>
        <div className="flex gap-2">
          <div className="skeleton h-11 w-32" />
          <div className="skeleton h-11 w-32" />
        </div>
      </div>

      {/* Faixa 1 — Hero + 2x2 */}
      <div className="grid grid-cols-1 gap-4 min-[1040px]:grid-cols-12">
        <div className="ui-card min-[1040px]:col-span-5">
          <div className="skeleton h-4 w-24" />
          <div className="skeleton mt-4 h-10 w-44" />
          <div className="skeleton mt-3 h-4 w-36" />
          <div className="skeleton mt-6 h-3 w-full" />
          <div className="skeleton mt-6 h-10 w-full" />
        </div>
        <div className="grid grid-cols-1 gap-4 min-[640px]:grid-cols-2 min-[1040px]:col-span-7">
          {Array.from({ length: 4 }).map((_, index) => (
            <div key={index} className="ui-card">
              <div className="skeleton h-4 w-20" />
              <div className="skeleton mt-3 h-8 w-36" />
              <div className="skeleton mt-3 h-4 w-28" />
              <div className="skeleton mt-5 h-3 w-40" />
            </div>
          ))}
        </div>
      </div>

      {/* Faixa 3 — Gráfico + Composição */}
      <div className="grid grid-cols-1 gap-4 min-[1040px]:grid-cols-12">
        <div className="ui-card min-[1040px]:col-span-8">
          <div className="skeleton h-5 w-40" />
          <div className="skeleton mt-4 h-72 w-full" />
        </div>
        <div className="ui-card min-[1040px]:col-span-4">
          <div className="skeleton h-5 w-36" />
          <div className="skeleton mt-4 h-14 w-full" />
          <div className="skeleton mt-4 h-4 w-full" />
          <div className="skeleton mt-3 h-4 w-5/6" />
          <div className="skeleton mt-3 h-4 w-2/3" />
        </div>
      </div>
    </div>
  )
}
