import { StrictMode, useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { createBrowserRouter, Navigate, Outlet, RouterProvider, useLocation, useMatches } from "react-router"
import AjustesPage from "@/app/(loja)/ajustes/page"
import ClientesPage from "@/app/(loja)/clientes/page"
import ClientePage from "@/app/(loja)/clientes/[id]/page"
import EstoquePage from "@/app/(loja)/estoque/page"
import FilamentoPage from "@/app/(loja)/estoque/filamento/page"
import InsumoPage from "@/app/(loja)/estoque/insumo/page"
import FluxoPage from "@/app/(loja)/fluxo/page"
import GastosPage from "@/app/(loja)/gastos/page"
import OrcamentosPage from "@/app/(loja)/orcamentos/page"
import NovoOrcamentoPage from "@/app/(loja)/orcamentos/novo/page"
import OrcamentoPage from "@/app/(loja)/orcamentos/[id]/page"
import PainelPage from "@/app/(loja)/painel/page"
import PedidosPage from "@/app/(loja)/pedidos/page"
import NovoPedidoPage from "@/app/(loja)/pedidos/novo/page"
import PedidoPage from "@/app/(loja)/pedidos/[id]/page"
import ProducaoPage from "@/app/(loja)/producao/page"
import ProdutosPage from "@/app/(loja)/produtos/page"
import NovoProdutoPage from "@/app/(loja)/produtos/novo/page"
import ProdutoPage from "@/app/(loja)/produtos/[id]/page"
import CalculadoraPage from "@/app/(loja)/calculadora/page"
import RedesPage from "@/app/(loja)/redes/page"
import RetornoPage from "@/app/(loja)/redes/retorno/page"
import EntrarPage from "@/app/entrar/page"
import NotFound from "@/app/not-found"
import { Shell } from "@/components/shell"
import { ThemeSync } from "@/components/theme-sync"
import { RedirectSignal } from "@/lib/nav"
import { createClient } from "@/lib/supabase/server"
import "@/app/globals.css"

type Session =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "out" }
  | { status: "in"; email: string }

function useSession(): Session {
  const [session, setSession] = useState<Session>({ status: "loading" })

  useEffect(() => {
    let live = true
    let unsubscribe = () => {}
    createClient()
      .then((supabase) => {
        if (!live) return
        const { data } = supabase.auth.onAuthStateChange((_event, next) => {
          if (!live) return
          if (!next) {
            setSession({ status: "out" })
            return
          }
          const email = next.user.email
          setSession({ status: "in", email: email && email.length > 0 ? email : "Conta da loja" })
        })
        unsubscribe = () => data.subscription.unsubscribe()
      })
      .catch((error: unknown) => {
        if (!live) return
        setSession({
          status: "error",
          message: error instanceof Error ? error.message : "Não foi possível abrir a sessão.",
        })
      })
    return () => {
      live = false
      unsubscribe()
    }
  }, [])

  return session
}

function DocumentTitle() {
  const matches = useMatches()
  useEffect(() => {
    const titled = [...matches].reverse().find((match) => {
      const handle = match.handle as { title?: string } | undefined
      return Boolean(handle?.title)
    })
    const title = (titled?.handle as { title?: string } | undefined)?.title
    document.title = title ? `${title} · 3D CRM` : "3D CRM"
  }, [matches])
  return null
}

function Gate() {
  const session = useSession()
  const location = useLocation()

  if (session.status === "loading") {
    return (
      <p role="status" className="p-8 text-sm text-muted">
        Carregando…
      </p>
    )
  }
  if (session.status === "error") {
    return (
      <p role="alert" className="p-8 text-sm text-failure">
        {session.message}
      </p>
    )
  }

  const bare = location.pathname === "/entrar" || location.pathname === "/redes/retorno"
  if (session.status === "out" && location.pathname !== "/entrar") return <Navigate to="/entrar" replace />
  if (session.status === "in" && location.pathname === "/entrar") return <Navigate to="/painel" replace />
  if (session.status === "in" && !bare) {
    return (
      <Shell email={session.email}>
        <DocumentTitle />
        <Outlet />
      </Shell>
    )
  }
  return (
    <>
      <DocumentTitle />
      <Outlet />
    </>
  )
}

const router = createBrowserRouter([
  {
    element: <Gate />,
    children: [
      { path: "/", element: <Navigate to="/painel" replace /> },
      { path: "/entrar", element: <EntrarPage />, handle: { title: "Entrar" } },
      { path: "/redes/retorno", element: <RetornoPage /> },
      { path: "/painel", element: <PainelPage />, handle: { title: "Visão geral" } },
      { path: "/fluxo", element: <FluxoPage />, handle: { title: "Fluxo" } },
      { path: "/produtos", element: <ProdutosPage />, handle: { title: "Produtos" } },
      { path: "/produtos/novo", element: <NovoProdutoPage />, handle: { title: "Novo produto" } },
      { path: "/produtos/:id", element: <ProdutoPage />, handle: { title: "Produto" } },
      { path: "/calculadora", element: <CalculadoraPage />, handle: { title: "Calculadora" } },
      { path: "/orcamentos", element: <OrcamentosPage />, handle: { title: "Orçamentos" } },
      { path: "/orcamentos/novo", element: <NovoOrcamentoPage />, handle: { title: "Novo orçamento" } },
      { path: "/orcamentos/:id", element: <OrcamentoPage />, handle: { title: "Orçamento" } },
      { path: "/pedidos", element: <PedidosPage />, handle: { title: "Pedidos" } },
      { path: "/pedidos/novo", element: <NovoPedidoPage />, handle: { title: "Novo pedido" } },
      { path: "/pedidos/:id", element: <PedidoPage />, handle: { title: "Pedido" } },
      { path: "/producao", element: <ProducaoPage />, handle: { title: "Produção" } },
      { path: "/estoque", element: <EstoquePage />, handle: { title: "Estoque" } },
      { path: "/estoque/filamento", element: <FilamentoPage />, handle: { title: "Filamento" } },
      { path: "/estoque/insumo", element: <InsumoPage />, handle: { title: "Insumo" } },
      { path: "/clientes", element: <ClientesPage />, handle: { title: "Clientes" } },
      { path: "/clientes/:id", element: <ClientePage />, handle: { title: "Cliente" } },
      { path: "/gastos", element: <GastosPage />, handle: { title: "Gastos" } },
      { path: "/redes", element: <RedesPage />, handle: { title: "Redes" } },
      { path: "/ajustes", element: <AjustesPage />, handle: { title: "Ajustes" } },
      { path: "*", element: <NotFound />, handle: { title: "Página não encontrada" } },
    ],
  },
])

window.addEventListener("unhandledrejection", (event) => {
  if (event.reason instanceof RedirectSignal) event.preventDefault()
})

const root = document.getElementById("root")
if (!root) throw new Error("Não encontrei o elemento raiz.")

createRoot(root).render(
  <StrictMode>
    <ThemeSync />
    <RouterProvider router={router} />
  </StrictMode>,
)
