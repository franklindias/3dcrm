const listeners = new Set<() => void>()
let revision = 0

type SpaNavigate = (to: string, options?: { replace?: boolean }) => void

let spaNavigate: SpaNavigate | null = null

export function bindSpaNavigate(navigate: SpaNavigate | null) {
  spaNavigate = navigate
}

export function revalidatePath(_path: string) {
  revision += 1
  for (const listener of listeners) listener()
}

export function subscribeRevision(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function currentRevision() {
  return revision
}

export class RedirectSignal extends Error {
  readonly to: string

  constructor(to: string) {
    super("redirect")
    this.name = "RedirectSignal"
    this.to = to
  }
}

export class NotFoundSignal extends Error {
  constructor() {
    super("not found")
    this.name = "NotFoundSignal"
  }
}

export function redirect(to: string): never {
  if (!/^https?:\/\//i.test(to) && spaNavigate) {
    const url = new URL(to, window.location.origin)
    spaNavigate(`${url.pathname}${url.search}${url.hash}`, { replace: true })
    throw new RedirectSignal(to)
  }
  if (/^https?:\/\//i.test(to)) {
    window.location.assign(to)
  } else {
    const url = new URL(to, window.location.origin)
    window.location.assign(`${url.pathname}${url.search}${url.hash}`)
  }
  throw new RedirectSignal(to)
}

export function notFound(): never {
  throw new NotFoundSignal()
}

export function clientAction<Args extends unknown[], Result>(
  action: (...args: Args) => Promise<Result>,
): (...args: Args) => Promise<Result> {
  return async (...args) => {
    try {
      return await action(...args)
    } catch (error) {
      if (error instanceof RedirectSignal) return undefined as Result
      throw error
    }
  }
}
