export const sections = [
  {
    href: "/painel",
    label: "Painel",
    empty: "Os números do período aparecem depois da primeira venda.",
  },
  {
    href: "/produtos",
    label: "Produtos",
    empty: "Nenhum produto ainda. Cadastre a primeira peça para calcular o preço.",
  },
  {
    href: "/orcamentos",
    label: "Orçamentos",
    empty: "Nenhum orçamento ainda. Monte o primeiro quando o cliente pedir a peça.",
  },
  {
    href: "/pedidos",
    label: "Pedidos",
    empty: "Nenhum pedido ainda. Confirme um orçamento ou registre a venda.",
  },
  {
    href: "/producao",
    label: "Produção",
    empty: "A fila está vazia. Envie uma linha para imprimir.",
  },
  {
    href: "/estoque",
    label: "Estoque",
    empty: "Nenhum material ainda. Lance a primeira compra para calcular.",
  },
  {
    href: "/clientes",
    label: "Clientes",
    empty: "Nenhum cliente ainda. Cadastre quem vai receber o orçamento.",
  },
  {
    href: "/gastos",
    label: "Gastos",
    empty: "Nenhum gasto ainda. A compra de material entra aqui.",
  },
  {
    href: "/redes",
    label: "Redes",
    empty: "Nenhuma conta conectada. Conecte o Instagram para publicar.",
  },
  {
    href: "/ajustes",
    label: "Ajustes",
    empty: "Defina a energia, as taxas e as impressoras da loja.",
  },
] as const

export type Section = (typeof sections)[number]

export function sectionFromPath(pathname: string): Section | undefined {
  return sections.find(
    (section) => pathname === section.href || pathname.startsWith(`${section.href}/`),
  )
}
