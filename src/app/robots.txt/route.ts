import { NextRequest } from "next/server"
import { locales, pathnames } from "@i18n/routing"
import { isNoIndexEnabled } from "@lib/seo/noindex"

/**
 * Pages crawlers shouldn't visit: private (cart, checkout, account, orders)
 * and search results (thin, endless). Every URL carries a locale prefix and
 * most of these paths are translated, so each locale's path is listed: a bare
 * "/checkout" matches nothing on this site.
 */
const PRIVATE_ROUTES = [
  "/cart",
  "/checkout",
  "/account",
  "/order/[id]/confirmed",
  "/track-my-order",
  "/results/[query]",
] as const

const disallowedPaths = () => {
  const paths = new Set<string>()
  for (const route of PRIVATE_ROUTES) {
    const value = pathnames[route as keyof typeof pathnames] as
      | string
      | Record<string, string>
    for (const locale of locales) {
      const path = typeof value === "string" ? value : value[locale]
      if (!path) continue
      // "/order/[id]/confirmed" -> "/order/", "/results/[query]" -> "/results/"
      const prefix = path.split("[")[0]
      // Exact page and its subpages only: a bare prefix would also block e.g.
      // a "/en-us/cartable-..." category
      if (prefix.endsWith("/")) paths.add(`/${locale}${prefix}`)
      else
        paths
          .add(`/${locale}${prefix}$`)
          .add(`/${locale}${prefix}/`)
          .add(`/${locale}${prefix}?`)
    }
  }
  return Array.from(paths).sort()
}

export async function GET(request: NextRequest) {
  if (isNoIndexEnabled()) {
    return new Response("User-agent: *\nDisallow: /\n", {
      headers: {
        "Content-Type": "text/plain",
        "Cache-Control": "no-store",
      },
    })
  }

  const host = request.headers.get("host") ?? ""
  const protocol = request.headers.get("x-forwarded-proto") ?? "https"
  const sitemapUrl = `${protocol}://${host}/sitemap_index.xml`

  const content = `User-agent: *
Allow: /
${disallowedPaths()
  .map((path) => `Disallow: ${path}`)
  .join("\n")}
Disallow: /*?*sortBy=
Sitemap: ${sitemapUrl}
`

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  })
}
