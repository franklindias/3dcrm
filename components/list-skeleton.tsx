export function ListSkeleton({ rows = 8 }: { rows?: number }) {
  return (
    <article aria-busy="true" className="flex flex-col gap-4">
      <p className="sr-only" role="status">
        Carregando…
      </p>
      <div className="flex items-center justify-between gap-3">
        <div className="skeleton h-7 w-40" />
        <div className="skeleton h-11 w-32" />
      </div>
      <div className="skeleton h-11 w-full max-w-xl" />
      <div className="flex gap-3">
        <div className="skeleton h-16 flex-1" />
        <div className="skeleton h-16 flex-1" />
      </div>
      <div className="rounded-[8px] border border-line bg-surface p-4">
        <div className="skeleton mb-3 h-4 w-full" />
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="skeleton mb-2 h-10 w-full last:mb-0" />
        ))}
      </div>
    </article>
  )
}
