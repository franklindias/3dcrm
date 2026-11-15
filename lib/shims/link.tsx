import type { ReactNode } from "react"
import { Link as RouterLink } from "react-router"

type LinkProps = {
  href: string
  replace?: boolean
  scroll?: boolean
  children?: ReactNode
} & Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">

export default function Link({ href, replace, scroll: _scroll, ...props }: LinkProps) {
  return <RouterLink to={href} replace={replace} {...props} />
}
