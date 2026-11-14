import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"
import { publicSupabaseEnv } from "@/lib/supabase/env"

export async function sessionFromRequest(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const { url, key } = publicSupabaseEnv()

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll()
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value)
        })
        supabaseResponse = NextResponse.next({ request })
        cookiesToSet.forEach(({ name, value, options }) => {
          supabaseResponse.cookies.set(name, value, options)
        })
        applyCacheHeaders(supabaseResponse, headers)
      },
    },
  })

  const { data } = await supabase.auth.getClaims()
  const signedIn = Boolean(data?.claims)

  return { supabaseResponse, signedIn }
}

export function redirectWithSession(source: NextResponse, target: NextRequest, pathname: string) {
  const url = target.nextUrl.clone()
  url.pathname = pathname
  url.search = ""
  const redirect = NextResponse.redirect(url)
  source.cookies.getAll().forEach((cookie) => {
    redirect.cookies.set(cookie)
  })
  for (const header of ["cache-control", "expires", "pragma"]) {
    const value = source.headers.get(header)
    if (value) redirect.headers.set(header, value)
  }
  return redirect
}

function applyCacheHeaders(
  response: NextResponse,
  headers: Headers | Record<string, string> | undefined,
) {
  if (!headers) return
  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      response.headers.set(key, value)
    })
    return
  }
  for (const [key, value] of Object.entries(headers)) {
    if (value) response.headers.set(key, value)
  }
}
