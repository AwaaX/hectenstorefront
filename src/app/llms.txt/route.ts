import { NextRequest } from "next/server"
import { pathnames } from "@i18n/routing"

/** Locale -> country/language name, in each storefront's own language. */
const STOREFRONTS: [string, string][] = [
  ["fr-fr", "France (Français)"],
  ["en-us", "United States (English)"],
  ["es-es", "España (Español)"],
  ["de-de", "Deutschland (Deutsch)"],
  ["it-it", "Italia (Italiano)"],
  ["nl-nl", "Nederland (Nederlands)"],
  ["pt-pt", "Portugal (Português)"],
  ["sv-se", "Sverige (Svenska)"],
]

const localized = (route: keyof typeof pathnames, locale: string) => {
  const value = pathnames[route] as string | Record<string, string>
  return typeof value === "string" ? value : value[locale]
}

export async function GET(request: NextRequest) {
  const host = request.headers.get("host") ?? "www.hecten.com"
  const protocol = request.headers.get("x-forwarded-proto") ?? "https"
  const baseUrl = `${protocol}://${host}`

  const list = (route: keyof typeof pathnames) =>
    STOREFRONTS.map(
      ([locale, name]) => `- **${name}**: ${baseUrl}/${locale}${localized(route, locale)}`
    ).join("\n")

  const content = `# Hecten

> Hecten is a high-end accessories brand from Toulouse, France (founded 2021), specializing in functional and durable items designed for comfort, organization and everyday travel: toiletry bags, make-up bags, vanity cases and travel organizers. Slogan: "Be organized, be better."

## Products

- **Toiletry bags**: for men, women and children; hanging, large-capacity, travel, compartmentalized and leather models.
- **Make-up bags and pouches**: small and large, many colours and prints.
- **Vanity cases**: rigid, travel and make-up vanity cases for adults and children.
- **Make-up cases and boxes**.

Each product page lists its colours, dimensions, materials, price in the visitor's currency, stock, and customer reviews.

## Storefronts

${list("/products")}

## Customer service

${list("/customer-service")}

- **Email**: customer@hecten.com
- **Phone**: +33 7 56 94 39 32 (Monday to Friday, 10:00-14:00 CET)

## Additional resources

- **Sitemap**: ${baseUrl}/sitemap_index.xml
`

  return new Response(content, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  })
}
