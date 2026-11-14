import { assertEquals } from "jsr:@std/assert@1"
import {
  customerById,
  customersForNewSale,
  openSale,
  prepareCustomer,
  type Customer,
} from "./domain.ts"

const active: Customer = {
  id: "1",
  name: "Cliente do suporte",
  phone: "11988887777",
  birthday: null,
  archived: false,
}

const archived: Customer = {
  id: "2",
  name: "Cliente do vaso",
  phone: "11977776666",
  birthday: { day: 14, month: 11 },
  archived: true,
}

Deno.test("opening a sale without a customer id is refused", () => {
  assertEquals(openSale({ customerId: null }), {
    ok: false,
    message: "Cadastre o cliente antes de gravar a venda.",
  })
  assertEquals(openSale({ customerId: "   " }), {
    ok: false,
    message: "Cadastre o cliente antes de gravar a venda.",
  })
  assertEquals(openSale({ customerId: "42" }), {
    ok: true,
    customerId: "42",
  })
})

Deno.test("an archived customer is absent from a new sale and still opens by id", () => {
  assertEquals(
    customersForNewSale([active, archived]).map((customer) => customer.id),
    ["1"],
  )
  assertEquals(customerById([active, archived], "2"), archived)
  assertEquals(customerById([active, archived], "999"), null)
})

Deno.test("a customer requires a name and a phone", () => {
  assertEquals(prepareCustomer({ name: "  ", phone: "11988887777", birthday: null }), {
    ok: false,
    message: "Informe o nome do cliente.",
  })
  assertEquals(prepareCustomer({ name: "Cliente do suporte", phone: "   ", birthday: null }), {
    ok: false,
    message: "Informe o telefone do cliente.",
  })
  assertEquals(
    prepareCustomer({ name: " Cliente do suporte ", phone: " 11988887777 ", birthday: null }),
    {
      ok: true,
      customer: { name: "Cliente do suporte", phone: "11988887777", birthday: null },
    },
  )
})

Deno.test("a birthday is an optional day and month, without a year", () => {
  assertEquals(
    prepareCustomer({
      name: "Cliente do suporte",
      phone: "11988887777",
      birthday: { day: 29, month: 2 },
    }),
    {
      ok: true,
      customer: {
        name: "Cliente do suporte",
        phone: "11988887777",
        birthday: { day: 29, month: 2 },
      },
    },
  )
  assertEquals(
    prepareCustomer({
      name: "Cliente do suporte",
      phone: "11988887777",
      birthday: { day: 14, month: null },
    }),
    {
      ok: false,
      message: "Aniversário precisa de dia e mês, ou de nenhum dos dois.",
    },
  )
  assertEquals(
    prepareCustomer({
      name: "Cliente do suporte",
      phone: "11988887777",
      birthday: { day: 31, month: 4 },
    }),
    {
      ok: false,
      message: "Esse aniversário não é um dia válido.",
    },
  )
})
