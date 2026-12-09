/**
 * Reads the `iat` / `exp` claims (seconds since epoch) of a JWT without
 * verifying it: only used to know when the Medusa auth token expires.
 * Works in the edge runtime (middleware) and in Node.
 */
export const getJwtTimes = (
  token: string
): { iat?: number; exp?: number } | null => {
  try {
    const payload = token.split(".")[1]
    if (!payload) return null
    const base64 = payload.replace(/-/g, "+").replace(/_/g, "/")
    const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4)
    const claims = JSON.parse(atob(padded))
    return {
      iat: typeof claims.iat === "number" ? claims.iat : undefined,
      exp: typeof claims.exp === "number" ? claims.exp : undefined,
    }
  } catch {
    return null
  }
}

/** Seconds until the token expires (negative once expired), or null if unknown. */
export const getJwtSecondsLeft = (token: string): number | null => {
  const exp = getJwtTimes(token)?.exp
  return exp === undefined ? null : exp - Math.floor(Date.now() / 1000)
}
