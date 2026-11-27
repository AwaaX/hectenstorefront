/**
 * Site-wide "noindex" switch for pre-production environments.
 * ROBOTS_NOINDEX=true (or 1) tells search engines not to index or follow any
 * page. Read at request time on the server, so it is set per environment
 * (staging) rather than baked into the build. Leave it unset on production.
 */
export const isNoIndexEnabled = (): boolean => {
  const value = process.env.ROBOTS_NOINDEX?.trim().toLowerCase()
  return value === "true" || value === "1"
}
