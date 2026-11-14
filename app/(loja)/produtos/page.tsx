import type { Metadata } from "next"
import { SectionPage } from "@/components/section-page"
import { sections } from "@/lib/sections"

const section = sections[1]

export const metadata: Metadata = {
  title: section.label,
}

export default function Page() {
  return <SectionPage section={section} />
}
