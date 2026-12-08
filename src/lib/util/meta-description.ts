/** Plain text from catalogue HTML (WP block markup, category descriptions). */
export const stripHtml = (html?: string | null) =>
  (html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#0?39;|&apos;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&[a-z0-9#]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim()

/**
 * A search-snippet sized description: whole sentences up to 160 characters,
 * else the text cut at a word with an ellipsis. Used when the SEO module has
 * no description for the page (imported subtitles are 700+ characters, which
 * Google truncates).
 */
export const toMetaDescription = (text: string, max = 160) => {
  const clean = text.replace(/\s+/g, " ").trim()
  if (clean.length <= max) return clean

  const sentences = clean.match(/[^.!?]+[.!?]+(\s|$)/g) ?? []
  let out = ""
  for (const sentence of sentences) {
    if ((out + sentence).trim().length > max) break
    out += sentence
  }
  if (out.trim().length >= 100) return out.trim()

  const cut = clean.slice(0, max - 1)
  return `${cut.slice(0, cut.lastIndexOf(" ")).replace(/[\s,;:.-]+$/, "")}…`
}

/** "fr-fr" → "fr_FR" (Open Graph) */
export const toOgLocale = (locale: string) => {
  const [lang, cc] = locale.split("-")
  return cc ? `${lang.toLowerCase()}_${cc.toUpperCase()}` : lang.toLowerCase()
}
