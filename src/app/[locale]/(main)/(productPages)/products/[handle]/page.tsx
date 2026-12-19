import { Metadata } from "next"
import { notFound } from "next/navigation"
import { permanentRedirect } from "@i18n/routing"
import {
  getCachedProductTranslations,
  getProductPageData,
} from "@lib/data/product-page"
import {
  generateProductJsonLd,
  generateProductMetadata,
} from "@lib/seo/product-page"
import { getProductStaticParams } from "@lib/static-params"
import { extractCountryCode } from "@lib/util/locale"
import { resolveLocalizedHandle } from "@lib/util/localized-handle"
import { getLocalizedBreadcrumbCategories } from "@lib/data/breadcrumbs"
import { variantFromQuery } from "@lib/util/variant-params"
import JsonLd from "@modules/common/components/json-ld"
import { BreadcrumbsNavigation } from "@modules/common/components/swh/navigation"
import ProductTemplate from "@modules/products/templates"

type Props = {
  params: Promise<{ locale: string; handle: string }>
  // ?v_id=variant_… (old links, feeds) or readable options: ?couleur=noir
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export function generateStaticParams() {
  return getProductStaticParams()
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return generateProductMetadata(await props.params)
}

export default async function ProductPage(props: Props) {
  const { locale, handle } = await props.params
  const searchParams = await props.searchParams
  const vId = Array.isArray(searchParams.v_id) ? searchParams.v_id[0] : searchParams.v_id
  const countryCode = extractCountryCode(locale)

  const [data, translations] = await Promise.all([
    getProductPageData(countryCode, handle),
    getCachedProductTranslations(handle),
  ])

  // A product that doesn't exist (or isn't sold here) is a real 404, not a
  // redirect to the homepage (a "soft 404" for search engines)
  if (!data) {
    notFound()
  }

  // Products resolve by any locale's handle; send visitors to this locale's one
  const localizedHandle = translations
    ? resolveLocalizedHandle({
        handle: translations.handle,
        customTranslation: translations.custom_translation,
        locale,
      })
    : null

  if (localizedHandle && localizedHandle !== decodeURIComponent(handle)) {
    return permanentRedirect({
      href: {
        pathname: "/products/[handle]",
        params: { handle: localizedHandle },
        // Keep the chosen variant (?couleur=noir or ?v_id=…) across the redirect
        query: Object.keys(searchParams).length
          ? Object.fromEntries(
              Object.entries(searchParams).flatMap(([k, v]) =>
                v === undefined ? [] : [[k, Array.isArray(v) ? v[0] : v]]
              )
            )
          : undefined,
      },
      locale,
    })
  }

  const { product, region } = data
  const selectedVariantId = vId || variantFromQuery(product, searchParams)?.id
  const jsonLd = await generateProductJsonLd({
    product,
    region,
    locale,
    handle,
  })

  return (
    <>
      <JsonLd id="product-jsonld" data={jsonLd} />
      <BreadcrumbsNavigation
        title={product.title}
        hideMainTitle={true}
        localizeTitle={false}
        parents={await getLocalizedBreadcrumbCategories(product.categories ?? [], locale)}
      />
      <ProductTemplate
        product={product}
        region={region}
        countryCode={countryCode}
        selectedVariantId={selectedVariantId}
      />
    </>
  )
}
