import { type NextRequest } from "next/server"
import { redirectWithSession, sessionFromRequest } from "@/lib/supabase/session"

export async function proxy(request: NextRequest) {
  const { supabaseResponse, signedIn } = await sessionFromRequest(request)
  const pathname = request.nextUrl.pathname
  const isLogin = pathname === "/entrar"

  if (!signedIn && !isLogin) {
    return redirectWithSession(supabaseResponse, request, "/entrar")
  }

  if (signedIn && isLogin) {
    return redirectWithSession(supabaseResponse, request, "/painel")
  }

  return supabaseResponse
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
}
