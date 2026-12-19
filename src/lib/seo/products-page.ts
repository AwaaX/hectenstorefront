import { Metadata } from "next"
import { pageNumberOf, pageQuery } from "@lib/seo/pagination"
import { getTranslations } from "next-intl/server"
import { pathnames } from "@i18n/routing"
import { buildHreflangAlternates, getLocalizedMetadata } from "@lib/util/metadata"
import { getCompanyInformation } from "@lib/data/information"
import { getSiteUrl } from "@lib/util/env"
import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildWebPageJsonLd,
  buildWebsiteJsonLd,
} from "@lib/util/jsonld-utils"

/** The localized all-products pathname, e.g. "/produits" for fr-fr. */
export const getLocalizedProductsPath = (locale: string): string | null => {
  const paths = pathnames["/products"] as Record<string, string>
  return paths[locale.toLowerCase()] ?? paths["en-us"] ?? null
}

/** Absolute URL of the all-products page in `locale`. */
export const getProductsPageUrl = (locale: string) =>
  `${getSiteUrl()}/${locale}${getLocalizedProductsPath(locale) ?? ""}`

/** "fr-fr" → "fr_FR" */
const toOgLocale = (locale: string) => {
  const [lang, cc] = locale.split("-")
  return cc ? `${lang}_${cc.toUpperCase()}` : lang
}

export async function generateProductsMetadata(
  currentLocale: string,
  query: Record<string, string | string[] | undefined> = {}
): Promise<Metadata> {
  // Unfiltered page 2+ is canonical to itself; filtered views to the plain list
  const filtered = Object.keys(query).some((k) => k !== "page" && k !== "sortBy")
  const pagination = filtered ? "" : pageQuery(pageNumberOf(query.page))

  const alternates = await buildHreflangAlternates((locale) => {
    const path = getLocalizedProductsPath(locale)
    return path ? `/${locale.toLowerCase()}${path}${pagination}` : null
  }, currentLocale)

  const metadata = await getLocalizedMetadata(
    "Metadata.Products",
    undefined,
    alternates
  )

  return {
    ...metadata,
    openGraph: {
      type: "website",
      siteName: "Hecten",
      locale: toOgLocale(currentLocale),
      url: `${getProductsPageUrl(currentLocale)}${pagination}`,
      title: metadata.title ?? undefined,
      description: metadata.description ?? undefined,
    },
  }
}

export async function generateProductsJsonLd(locale: string) {
  const baseUrl = getSiteUrl()
  const homeUrl = `${baseUrl}/${locale}/`
  const currentUrl = getProductsPageUrl(locale)
  const [companyInfo, tMeta, tCrumbs] = await Promise.all([
    getCompanyInformation(),
    getTranslations({ locale, namespace: "Metadata.Products" }),
    getTranslations({ locale, namespace: "Common.Breadcrumbs" }),
  ])
  const name = tCrumbs("products")

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(companyInfo, baseUrl),
      buildWebsiteJsonLd(companyInfo, baseUrl, homeUrl, locale),
      buildBreadcrumbJsonLd(`${currentUrl}#breadcrumb`, [
        { name: tCrumbs("home"), url: homeUrl },
        { name, url: currentUrl },
      ]),
      {
        ...buildWebPageJsonLd(
          baseUrl,
          `${currentUrl}#webpage`,
          name,
          tMeta("description"),
          locale
        ),
        "@type": "CollectionPage",
        url: currentUrl,
        breadcrumb: { "@id": `${currentUrl}#breadcrumb` },
      },
    ],
  }
}
