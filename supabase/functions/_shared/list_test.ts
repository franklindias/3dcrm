import { assertEquals } from "jsr:@std/assert@1"
import { listPage, type ListSource } from "../../../lib/list.ts"

type Row = {
  id: string
  name: string
  phone: string
}

const rows: readonly Row[] = [
  { id: "1", name: "Suporte de câmera", phone: "11988887777" },
  { id: "2", name: "Vaso baixo", phone: "11977776666" },
]

const source: ListSource<Row> = {
  search: (row) => [row.name, row.phone],
  filters: [],
  columns: [
    { id: "name", text: (row) => row.name },
    { id: "phone", text: (row) => row.phone },
  ],
}

Deno.test("uma busca vazia conserva as linhas da consulta", () => {
  const expected = {
    rows: [
      { id: "1", name: "Suporte de câmera", phone: "11988887777" },
      { id: "2", name: "Vaso baixo", phone: "11977776666" },
    ],
    total: 2,
    activeFilters: [],
  }

  assertEquals(
    listPage(rows, { search: "", filters: [], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 }, source),
    expected,
  )
  assertEquals(
    listPage(rows, { search: "   ", filters: [], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 }, source),
    expected,
  )
})

const catalog: readonly Row[] = [
  { id: "1", name: "Suporte de câmera", phone: "11988887777" },
  { id: "2", name: "Vaso baixo", phone: "11977776666" },
  { id: "3", name: "Gancho de parede", phone: "21988880000" },
]

Deno.test("a busca por nome ou telefone devolve as linhas que cabem na consulta", () => {
  assertEquals(
    listPage(catalog, { search: "vaso", filters: [], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 }, source),
    {
      rows: [{ id: "2", name: "Vaso baixo", phone: "11977776666" }],
      total: 1,
      activeFilters: [{ id: "busca", label: "vaso" }],
    },
  )
  assertEquals(
    listPage(catalog, { search: "8888", filters: [], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 }, source),
    {
      rows: [
        { id: "3", name: "Gancho de parede", phone: "21988880000" },
        { id: "1", name: "Suporte de câmera", phone: "11988887777" },
      ],
      total: 2,
      activeFilters: [{ id: "busca", label: "8888" }],
    },
  )
})

const pieces: readonly Row[] = [
  { id: "01", name: "Peça 01", phone: "11900000001" },
  { id: "02", name: "Peça 02", phone: "11900000002" },
  { id: "03", name: "Peça 03", phone: "11900000003" },
  { id: "04", name: "Peça 04", phone: "11900000004" },
  { id: "05", name: "Peça 05", phone: "11900000005" },
  { id: "06", name: "Peça 06", phone: "11900000006" },
  { id: "07", name: "Peça 07", phone: "11900000007" },
  { id: "08", name: "Peça 08", phone: "11900000008" },
  { id: "09", name: "Peça 09", phone: "11900000009" },
  { id: "10", name: "Peça 10", phone: "11900000010" },
  { id: "11", name: "Peça 11", phone: "11900000011" },
  { id: "12", name: "Peça 12", phone: "11900000012" },
  { id: "13", name: "Peça 13", phone: "11900000013" },
  { id: "14", name: "Peça 14", phone: "11900000014" },
  { id: "15", name: "Peça 15", phone: "11900000015" },
  { id: "16", name: "Peça 16", phone: "11900000016" },
  { id: "17", name: "Peça 17", phone: "11900000017" },
  { id: "18", name: "Peça 18", phone: "11900000018" },
  { id: "19", name: "Peça 19", phone: "11900000019" },
  { id: "20", name: "Peça 20", phone: "11900000020" },
  { id: "21", name: "Peça 21", phone: "11900000021" },
]

Deno.test("a página visível tem 20 linhas e o total conta a consulta inteira", () => {
  const query = {
    search: "",
    filters: [],
    sort: { column: "name" as const, direction: "asc" as const },
    pageSize: 20 as const,
  }

  assertEquals(listPage(pieces, { ...query, page: 1 }, source), {
    rows: [
      { id: "01", name: "Peça 01", phone: "11900000001" },
      { id: "02", name: "Peça 02", phone: "11900000002" },
      { id: "03", name: "Peça 03", phone: "11900000003" },
      { id: "04", name: "Peça 04", phone: "11900000004" },
      { id: "05", name: "Peça 05", phone: "11900000005" },
      { id: "06", name: "Peça 06", phone: "11900000006" },
      { id: "07", name: "Peça 07", phone: "11900000007" },
      { id: "08", name: "Peça 08", phone: "11900000008" },
      { id: "09", name: "Peça 09", phone: "11900000009" },
      { id: "10", name: "Peça 10", phone: "11900000010" },
      { id: "11", name: "Peça 11", phone: "11900000011" },
      { id: "12", name: "Peça 12", phone: "11900000012" },
      { id: "13", name: "Peça 13", phone: "11900000013" },
      { id: "14", name: "Peça 14", phone: "11900000014" },
      { id: "15", name: "Peça 15", phone: "11900000015" },
      { id: "16", name: "Peça 16", phone: "11900000016" },
      { id: "17", name: "Peça 17", phone: "11900000017" },
      { id: "18", name: "Peça 18", phone: "11900000018" },
      { id: "19", name: "Peça 19", phone: "11900000019" },
      { id: "20", name: "Peça 20", phone: "11900000020" },
    ],
    total: 21,
    activeFilters: [],
  })
  assertEquals(listPage(pieces, { ...query, page: 2 }, source), {
    rows: [{ id: "21", name: "Peça 21", phone: "11900000021" }],
    total: 21,
    activeFilters: [],
  })
})

type BirthdayRow = Row & { soon: boolean }

const birthdays: readonly BirthdayRow[] = [
  { id: "1", name: "Suporte de câmera", phone: "11988887777", soon: true },
  { id: "2", name: "Vaso baixo", phone: "11977776666", soon: false },
  { id: "3", name: "Gancho de parede", phone: "21988880000", soon: true },
]

const birthdaySource: ListSource<BirthdayRow> = {
  search: (row) => [row.name, row.phone],
  filters: [
    {
      id: "aniversario",
      label: "Aniversário nos próximos 7 dias",
      match: (row) => row.soon,
    },
  ],
  columns: [
    { id: "name", text: (row) => row.name },
    { id: "phone", text: (row) => row.phone },
  ],
}

Deno.test("um filtro ativo restringe a página e a busca vazia conserva essas linhas", () => {
  const expected = {
    rows: [
      { id: "3", name: "Gancho de parede", phone: "21988880000", soon: true },
      { id: "1", name: "Suporte de câmera", phone: "11988887777", soon: true },
    ],
    total: 2,
    activeFilters: [{ id: "aniversario", label: "Aniversário nos próximos 7 dias" }],
  }

  assertEquals(
    listPage(
      birthdays,
      { search: "", filters: ["aniversario"], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 },
      birthdaySource,
    ),
    expected,
  )
  assertEquals(
    listPage(
      birthdays,
      { search: "   ", filters: ["aniversario"], sort: { column: "name", direction: "asc" }, page: 1, pageSize: 20 },
      birthdaySource,
    ),
    expected,
  )
})

Deno.test("a ordem pedida muda a página visível", () => {
  assertEquals(
    listPage(
      catalog,
      { search: "", filters: [], sort: { column: "phone", direction: "desc" }, page: 1, pageSize: 20 },
      source,
    ),
    {
      rows: [
        { id: "3", name: "Gancho de parede", phone: "21988880000" },
        { id: "1", name: "Suporte de câmera", phone: "11988887777" },
        { id: "2", name: "Vaso baixo", phone: "11977776666" },
      ],
      total: 3,
      activeFilters: [],
    },
  )
})
