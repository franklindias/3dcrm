export const mainSections = [
  {
    href: "/painel",
    label: "Visão geral",
    empty: "Os números do mês aparecem depois da primeira venda.",
  },
  {
    href: "/fluxo",
    label: "Fluxo",
    empty: "Nenhum orçamento ou pedido em andamento.",
  },
  {
    href: "/pedidos",
    label: "Pedidos",
    empty: "Nenhum pedido ainda. Confirme um orçamento ou registre a venda.",
  },
  {
    href: "/orcamentos",
    label: "Orçamentos",
    empty: "Nenhum orçamento ainda. Monte o primeiro quando o cliente pedir a peça.",
  },
  {
    href: "/producao",
    label: "Produção",
    empty: "A fila está vazia. Envie uma linha para imprimir.",
  },
  {
    href: "/produtos",
    label: "Produtos",
    empty: "Nenhum produto ainda. Cadastre a primeira peça para calcular o preço.",
  },
  {
    href: "/calculadora",
    label: "Calculadora",
    empty: "Simule o custo e o preço sugerido sem cadastrar o produto.",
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
    label: "Financeiro",
    empty: "Nenhum gasto ainda. A compra de material entra aqui.",
  },
  {
    href: "/redes",
    label: "Redes sociais",
    empty: "Nenhuma conta conectada. Conecte o Instagram para publicar.",
  },
] as const

export const settingsSection = {
  href: "/ajustes",
  label: "Configurações",
  empty: "Defina a energia, as taxas e as impressoras da loja.",
} as const

export const sections = [...mainSections, settingsSection] as const

export type Section = (typeof sections)[number]

export function sectionFromPath(pathname: string): Section | undefined {
  return sections.find(
    (section) => pathname === section.href || pathname.startsWith(`${section.href}/`),
  )
}