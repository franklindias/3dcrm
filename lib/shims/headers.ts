export async function headers(): Promise<Headers> {
  return new Headers({
    host: window.location.host,
    "x-forwarded-host": window.location.host,
    "x-forwarded-proto": window.location.protocol.replace(":", ""),
  })
}
