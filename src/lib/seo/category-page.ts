import { Metadata } from "next"
import { getTranslations } from "next-intl/server"
import { notFound } from "next/navigation"
import { getCompanyInformation } from "@lib/data/information"
import {
  getCachedCategoryTranslations,
  getCategoryPageData,
} from "@lib/data/category-page"
import type { ExtendedProductCategory } from "@lib/data/categories"
import { getSeoFields } from "@lib/data/seo"
import { TITLE_SUFFIX } from "@lib/seo/product-page"
import { indexableRobots } from "@lib/seo/noindex"
import { getSiteUrl } from "@lib/util/env"
import { stripHtml, toMetaDescription, toOgLocale } from "@lib/util/meta-description"
import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
} from "@lib/util/jsonld-utils"
import { resolveLocalizedHandle } from "@lib/util/localized-handle"
import { buildHreflangAlternates } from "@lib/util/metadata"

type CategoryRouteParams = { locale: string; category: string[] }

/** The category's short intro (translated brief, else the brief module's). */
const categoryIntro = (category: ExtendedProductCategory) =>
  (category as { brief?: string | null }).brief || category.category_brief?.brief || ""

export const getCategoryHandle = (segments: string[]) =>
  segments.at(-1) as string

export async function generateCategoryMetadata({
  category: segments,
  locale,
}: CategoryRouteParams): Promise<Metadata> {
  try {
    const handle = getCategoryHandle(segments)
    const [category, ...segmentTranslations] = await Promise.all([
      getCategoryPageData(handle) as Promise<ExtendedProductCategory | undefined>,
      ...segments.map((seg) => getCachedCategoryTranslations(seg)),
    ])

    if (!category) {
      notFound()
    }

    const alternates = await buildHreflangAlternates((targetLocale) => {
      const localizedSegments = segmentTranslations.map((translations) => {
        if (!translations) return null
        return resolveLocalizedHandle({
          handle: translations.handle,
          customTranslation: translations.custom_translation,
          locale: targetLocale,
        })
      })

      if (localizedSegments.some((s) => s === null)) return null

      return `/${targetLocale.toLowerCase()}/${localizedSegments.join("/")}`
    }, locale)

    // hecten.com's own title / description (SEO module), else generated from
    // the category's intro text. Category descriptions are long HTML articles.
    const seo = await getSeoFields("product_category", category.id, locale)
    // Default "<name> - Hecten", as Rank Math generated on hecten.com
    const title = seo.meta_title || `${category.name}${TITLE_SUFFIX}`
    const description =
      seo.meta_description ||
      toMetaDescription(
        stripHtml(categoryIntro(category)) ||
          stripHtml(category.description) ||
          category.name
      )

    const image = category.product_category_image?.[0]?.url
    // Real dimensions unknown: none claimed
    const images = image ? [{ url: image, alt: category.name }] : []
    const ogLocales = Object.keys(alternates.languages ?? {})
      .filter((l) => l !== "x-default" && l.toLowerCase() !== locale.toLowerCase())
      .map(toOgLocale)

    return {
      title,
      description,
      ...indexableRobots(),
      alternates,
      openGraph: {
        type: "website",
        siteName: "Hecten",
        locale: toOgLocale(locale),
        alternateLocale: ogLocales,
        url: `${getSiteUrl()}/${locale.toLowerCase()}/${segments.join("/")}`,
        title,
        description,
        images,
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
        images,
      },
    }
  } catch (error) {
    notFound()
  }
}

export async function generateCategoryJsonLd({
  category,
  locale,
  segments,
}: {
  category: ExtendedProductCategory
  locale: string
  /** The category path as in the URL, parents first. */
  segments: string[]
}) {
  const baseUrl = getSiteUrl()
  const localePrefix = `/${locale}`
  const currentUrl = `${baseUrl}${localePrefix}/${segments.join("/")}`
  const [companyInfo, tCrumbs, seo] = await Promise.all([
    getCompanyInformation(),
    getTranslations({ locale, namespace: "Common.Breadcrumbs" }),
    getSeoFields("product_category", category.id, locale),
  ])
  const description =
    seo.meta_description ||
    toMetaDescription(
      stripHtml(categoryIntro(category)) || stripHtml(category.description) || category.name
    )
  const [lang, cc] = locale.split("-")
  const inLanguage = cc ? `${lang}-${cc.toUpperCase()}` : lang
  // Home > parent category (when nested) > this category, as the visible breadcrumb
  const parent = category.parent_category as { name?: string } | null | undefined
  const image = category.product_category_image?.[0]?.url

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(companyInfo, baseUrl),
      buildWebsiteJsonLd(
        companyInfo,
        baseUrl,
        `${baseUrl}${localePrefix}/`,
        locale
      ),
      buildBreadcrumbJsonLd(`${currentUrl}/#breadcrumb`, [
        { name: tCrumbs("home"), url: `${baseUrl}${localePrefix}/` },
        ...(segments.length > 1 && parent?.name
          ? [{ name: parent.name, url: `${baseUrl}${localePrefix}/${segments.slice(0, -1).join("/")}` }]
          : []),
        { name: category.name || "", url: currentUrl },
      ]),
      {
        "@type": "CollectionPage",
        "@id": `${currentUrl}/#webpage`,
        url: currentUrl,
        name: category.name || "",
        description,
        isPartOf: { "@id": `${baseUrl}/#website` },
        breadcrumb: { "@id": `${currentUrl}/#breadcrumb` },
        inLanguage,
        ...(image && { image }),
      },
    ],
  }
}
