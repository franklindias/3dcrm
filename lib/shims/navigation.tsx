import { useLocation, useNavigate } from "react-router"
import { revalidatePath } from "@/lib/nav"

export { notFound, redirect } from "@/lib/nav"

export function usePathname() {
  return useLocation().pathname
}

export function useRouter() {
  const navigate = useNavigate()
  return {
    push(href: string) {
      navigate(href)
    },
    replace(href: string, _options?: { scroll?: boolean }) {
      navigate(href, { replace: true })
    },
    refresh() {
      revalidatePath(window.location.pathname)
    },
    back() {
      navigate(-1)
    },
  }
}
