import Link from "next/link"

export default function NotFound() {
  return (
    <article className="enter max-w-md">
      <h1 className="text-xl font-medium leading-snug text-balance text-ink">
        Página não encontrada
      </h1>
      <p className="mt-4 text-muted">Esse endereço não faz parte da loja.</p>
      <Link href="/painel" className="btn-primary mt-8 inline-flex h-11 items-center justify-center px-4 text-sm">
        Ir para o painel
      </Link>
    </article>
  )
}
