import Link from "next/link"

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4">
      <h1 className="font-serif text-[2rem] leading-[1.1] tracking-[-0.03em] text-balance text-ink">
        Página não encontrada
      </h1>
      <p className="mt-4 text-muted">Esse endereço não faz parte da loja.</p>
      <Link href="/painel" className="btn-primary mt-8 inline-flex h-11 items-center justify-center px-4 text-sm">
        Ir para o painel
      </Link>
    </main>
  )
}
