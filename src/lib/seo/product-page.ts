import { Metadata } from "next"
import { notFound } from "next/navigation"
import { getTranslations } from "next-intl/server"
import { HttpTypes } from "@medusajs/types"
import { pathnames } from "@i18n/routing"
import { getCompanyInformation } from "@lib/data/information"
import {
  getCachedProductTranslations,
  getProductPageData,
} from "@lib/data/product-page"
import { getProductReviews } from "@lib/data/products"
import { getSeoFields } from "@lib/data/seo"
import { indexableRobots } from "@lib/seo/noindex"
import { getSiteUrl } from "@lib/util/env"
import {
  buildBreadcrumbJsonLd,
  buildOrganizationJsonLd,
  buildWebsiteJsonLd,
} from "@lib/util/jsonld-utils"
import { extractCountryCode } from "@lib/util/locale"
import { resolveLocalizedHandle } from "@lib/util/localized-handle"
import { buildHreflangAlternates } from "@lib/util/metadata"
import { getLocalizedBreadcrumbCategories } from "@lib/data/breadcrumbs"
import { stripHtml, toMetaDescription, toOgLocale } from "@lib/util/meta-description"
import { variantQuery } from "@lib/util/variant-params"
import { getOptionValueLabels } from "@lib/util/product-options"

type ProductRouteParams = { locale: string; handle: string }

const SITE_NAME = "Hecten"
export const TITLE_SUFFIX = ` - ${SITE_NAME}`
const JSONLD_REVIEWS = 5

export const getLocalizedProductSegment = (locale: string): string => {
  const productPaths = pathnames["/products/[handle]"]
  if (typeof productPaths === "string") {
    return "products"
  }
  const localeMapping = productPaths as Record<string, string>
  const path = localeMapping[locale.toLowerCase()] || localeMapping["en-us"]
  return path.split("/")[1] || "products"
}

/** "fr-fr" → "fr-FR" (schema.org inLanguage) */
const toLanguageTag = (locale: string) => {
  const [lang, cc] = locale.split("-")
  return cc ? `${lang.toLowerCase()}-${cc.toUpperCase()}` : lang.toLowerCase()
}

// Subtitles are HTML (WooCommerce's short description): plain text for meta
// descriptions and JSON-LD
const productText = (product: HttpTypes.StoreProduct) =>
  stripHtml(product.subtitle) || stripHtml(product.description) || product.title || ""

/** The variant's own image, else the product's first one. */
const variantImage = (
  product: HttpTypes.StoreProduct,
  variant: HttpTypes.StoreProductVariant
) =>
  variant.thumbnail ||
  (variant as { images?: { url: string }[] }).images?.[0]?.url ||
  product.images?.[0]?.url ||
  product.thumbnail ||
  undefined

/** schema.org property an option varies by (titles are translated per locale). */
const schemaPropertyFor = (optionTitle?: string | null) => {
  const title = (optionTitle ?? "").toLowerCase()
  if (/colou?r|couleur|farbe|colore|kleur|^cor$|färg/.test(title)) return "color"
  if (/size|taille|talla|gr(ö|oe|o)(ß|ss)e|taglia|maat|tamanho|storlek/.test(title))
    return "size"
  return null
}

const availabilityOf = (variant: HttpTypes.StoreProductVariant) => {
  if (!variant.manage_inventory || (variant.inventory_quantity ?? 0) > 0)
    return "https://schema.org/InStock"
  return variant.allow_backorder
    ? "https://schema.org/BackOrder"
    : "https://schema.org/OutOfStock"
}

/** Product URL in `locale` for the given handle. */
const productPath = (locale: string, handle: string) =>
  `/${locale.toLowerCase()}/${getLocalizedProductSegment(locale)}/${handle}`

export async function generateProductMetadata({
  locale,
  handle,
}: ProductRouteParams): Promise<Metadata> {
  const [data, translations] = await Promise.all([
    getProductPageData(extractCountryCode(locale), handle),
    getCachedProductTranslations(handle),
  ])

  if (!data) {
    notFound()
  }

  const { product } = data

  const alternates = await buildHreflangAlternates((targetLocale) => {
    const localizedHandle = translations
      ? resolveLocalizedHandle({
          handle: translations.handle,
          customTranslation: translations.custom_translation,
          locale: targetLocale,
        })
      : null

    return localizedHandle ? productPath(targetLocale, localizedHandle) : null
  }, locale)

  // hecten.com's own title / description (SEO module) when there is one
  const seo = await getSeoFields("product", product.id, locale)
  // Default "<name> - Hecten", as Rank Math generated on hecten.com
  const title =
    seo.meta_title || (product.title ? `${product.title}${TITLE_SUFFIX}` : SITE_NAME)
  const description = seo.meta_description || toMetaDescription(productText(product))
  const image = product.images?.[0]?.url || product.thumbnail
  // Real dimensions aren't known here: don't claim any (the old 1600x900 JPEG
  // was wrong for these portrait PNGs)
  const images = image ? [{ url: image, alt: title }] : []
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
      siteName: SITE_NAME,
      locale: toOgLocale(locale),
      alternateLocale: ogLocales,
      url: `${getSiteUrl()}${productPath(locale, handle)}`,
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
}

export async function generateProductJsonLd({
  product,
  region,
  locale,
  handle,
}: ProductRouteParams & {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
}) {
  const baseUrl = getSiteUrl()
  const homeUrl = `${baseUrl}/${locale}/`
  const currentUrl = `${baseUrl}${productPath(locale, handle)}`
  const pageId = `${currentUrl}#webpage`
  const inLanguage = toLanguageTag(locale)

  const [companyInfo, tCrumbs, reviews, seo] = await Promise.all([
    getCompanyInformation(),
    getTranslations({ locale, namespace: "Common.Breadcrumbs" }),
    getProductReviews({ productId: product.id, limit: JSONLD_REVIEWS }).catch(
      () => null
    ),
    getSeoFields("product", product.id, locale),
  ])

  // Same trail as the visible breadcrumb: Home > Category > Subcategory > Product
  const categories = await getLocalizedBreadcrumbCategories(
    product.categories ?? [],
    locale
  )
  const crumbs = [
    { name: tCrumbs("home"), url: homeUrl },
    ...categories.map((c) => ({
      name: c.name,
      url: `${baseUrl}/${locale}${c.handle}`,
    })),
    { name: product.title || "", url: currentUrl },
  ]

  const images = Array.from(
    new Set(
      [product.thumbnail, ...(product.images ?? []).map((i) => i.url)].filter(
        (u): u is string => !!u
      )
    )
  )
  const primaryImage = images[0]

  const description = productText(product)
  const currency = (region.currency_code || "eur").toUpperCase()
  // Stable for a year: prices are reviewed at least yearly
  const priceValidUntil = `${new Date().getFullYear() + 1}-12-31`
  const groupSku =
    (typeof product.metadata?.sku === "string" && product.metadata.sku) ||
    product.id

  // Option values in the page's language ("Blue", not the stored "Bleu")
  const valueLabels = new Map(
    (product.options ?? []).map((o) => [o.id, getOptionValueLabels(o)])
  )
  const valueLabel = (optionId: string | null | undefined, raw: string) =>
    valueLabels.get(optionId ?? "")?.get(raw) ?? raw

  const optionProps = new Map(
    (product.options ?? []).map((o) => [o.id, schemaPropertyFor(o.title)])
  )
  const variesBy = Array.from(
    new Set(
      (product.options ?? [])
        .filter((o) => new Set(o.values?.map((v) => v.value)).size > 1)
        .map((o) => optionProps.get(o.id))
        .filter((p): p is "color" | "size" => !!p)
    )
  ).map((p) => `https://schema.org/${p}`)

  const offerFor = (variant: HttpTypes.StoreProductVariant, url: string) => {
    const amount = variant.calculated_price?.calculated_amount
    return amount == null
      ? undefined
      : {
          "@type": "Offer",
          url,
          price: amount.toFixed(2),
          priceCurrency:
            variant.calculated_price?.currency_code?.toUpperCase() || currency,
          priceValidUntil,
          availability: availabilityOf(variant),
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": `${baseUrl}/#organization` },
        }
  }

  const variants = (product.variants ?? []).filter(
    (v) => v.calculated_price?.calculated_amount != null
  )

  const rating =
    reviews && reviews.count > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: Number(reviews.average_rating.toFixed(2)),
            bestRating: 5,
            worstRating: 1,
            ratingCount: reviews.count,
            reviewCount: reviews.count,
          },
          review: reviews.reviews.map((r) => ({
            "@type": "Review",
            ...(r.title && { name: r.title }),
            reviewBody: r.content,
            ...((r as { created_at?: string }).created_at && {
              datePublished: (r as { created_at?: string }).created_at,
            }),
            reviewRating: {
              "@type": "Rating",
              ratingValue: r.rating,
              bestRating: 5,
              worstRating: 1,
            },
            // "Anaïs D.", as on hecten.com
            author: {
              "@type": "Person",
              name: [r.first_name, r.last_name?.[0] && `${r.last_name[0]}.`]
                .filter(Boolean)
                .join(" ") || SITE_NAME,
            },
          })),
        }
      : {}

  const common = {
    "@id": `${currentUrl}#product`,
    name: product.title || "",
    description,
    brand: { "@type": "Brand", name: SITE_NAME },
    ...(categories.length && {
      category: categories.map((c) => c.name).join(" > "),
    }),
    ...(images.length && { image: images }),
    url: currentUrl,
    mainEntityOfPage: { "@id": pageId },
    ...rating,
  }

  // Several variants: a ProductGroup whose variants carry their own offer, as
  // hecten.com does; one variant: a plain Product
  const productNode =
    variants.length > 1
      ? {
          "@type": "ProductGroup",
          ...common,
          sku: groupSku,
          productGroupID: groupSku,
          ...(variesBy.length && { variesBy }),
          hasVariant: variants.map((variant) => {
            // Readable variant URL, as product cards link to (?couleur=noir&modele=…)
            const query = variantQuery(product, variant.id)
            const url = query
              ? `${currentUrl}?${new URLSearchParams(query).toString()}`
              : `${currentUrl}?v_id=${variant.id}`
            const values = (variant.options ?? [])
              .filter((o) => o.value)
              .map((o) => valueLabel(o.option_id, o.value))
            const props = Object.fromEntries(
              (variant.options ?? [])
                .map((o) => [
                  optionProps.get(o.option_id ?? ""),
                  o.value && valueLabel(o.option_id, o.value),
                ])
                .filter(([prop, value]) => prop && value)
            )
            const image = variantImage(product, variant)
            return {
              "@type": "Product",
              "@id": `${currentUrl}#variant-${variant.id}`,
              name: values.length
                ? `${product.title} - ${values.join(" / ")}`
                : variant.title || product.title,
              ...(variant.sku && { sku: variant.sku }),
              ...props,
              ...(image && { image }),
              offers: offerFor(variant, url),
            }
          }),
        }
      : {
          "@type": "Product",
          ...common,
          sku: variants[0]?.sku || groupSku,
          ...(variants[0] && { offers: offerFor(variants[0], currentUrl) }),
        }

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildOrganizationJsonLd(companyInfo, baseUrl),
      buildWebsiteJsonLd(companyInfo, baseUrl, homeUrl, locale),
      ...(primaryImage
        ? [
            {
              "@type": "ImageObject",
              "@id": primaryImage,
              url: primaryImage,
              caption: product.title || "",
              inLanguage,
            },
          ]
        : []),
      buildBreadcrumbJsonLd(`${currentUrl}#breadcrumb`, crumbs),
      {
        "@type": "ItemPage",
        "@id": pageId,
        url: currentUrl,
        name: product.title || "",
        description: seo.meta_description || toMetaDescription(description),
        ...(product.created_at && { datePublished: product.created_at }),
        ...(product.updated_at && { dateModified: product.updated_at }),
        isPartOf: { "@id": `${baseUrl}/#website` },
        ...(primaryImage && { primaryImageOfPage: { "@id": primaryImage } }),
        breadcrumb: { "@id": `${currentUrl}#breadcrumb` },
        inLanguage,
      },
      productNode,
    ],
  }
}
