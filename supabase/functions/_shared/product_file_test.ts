import { assertEquals } from "jsr:@std/assert@1"

import { acceptProductFile, downloadableFiles } from "./domain.ts"

Deno.test("stl e 3mf de até 50 MB entram", () => {
  assertEquals(acceptProductFile({ name: "suporte-camera.stl", bytes: 42 }), { accepted: true })
  assertEquals(acceptProductFile({ name: "tampa.3mf", bytes: 2048 }), { accepted: true })
  assertEquals(acceptProductFile({ name: "SUPORTE.STL", bytes: 52428800 }), { accepted: true })
  assertEquals(acceptProductFile({ name: "Tampa.3MF", bytes: 52428800 }), { accepted: true })
})

Deno.test("outro formato não entra", () => {
  assertEquals(acceptProductFile({ name: "nota.pdf", bytes: 42 }), {
    accepted: false,
    message: "Anexe um arquivo .stl ou .3mf.",
  })
  assertEquals(acceptProductFile({ name: "desenho.stl.exe", bytes: 42 }), {
    accepted: false,
    message: "Anexe um arquivo .stl ou .3mf.",
  })
  assertEquals(acceptProductFile({ name: "malha.obj", bytes: 42 }), {
    accepted: false,
    message: "Anexe um arquivo .stl ou .3mf.",
  })
})

Deno.test("produto sem arquivo não oferece download", () => {
  assertEquals(downloadableFiles([]), [])
  assertEquals(
    downloadableFiles([
      { id: "4", name: "suporte-camera.stl" },
      { id: "5", name: "tampa.3mf" },
    ]),
    [
      { id: "4", name: "suporte-camera.stl" },
      { id: "5", name: "tampa.3mf" },
    ],
  )
})

Deno.test("arquivo acima de 50 MB não entra", () => {
  assertEquals(acceptProductFile({ name: "suporte-camera.stl", bytes: 52428801 }), {
    accepted: false,
    message: "O arquivo passa de 50 MB. Envie um arquivo menor.",
  })
  assertEquals(acceptProductFile({ name: "tampa.3mf", bytes: 52428801 }), {
    accepted: false,
    message: "O arquivo passa de 50 MB. Envie um arquivo menor.",
  })
})
