import { Metadata } from "next"
import {
  generateProductsJsonLd,
  generateProductsMetadata,
} from "@lib/seo/products-page"
import { getTranslations } from "next-intl/server"
import JsonLd from "@modules/common/components/json-ld"
import { BreadcrumbsNavigation } from "@modules/common/components/swh"
import StoreTemplate from "@modules/store/templates"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"

type Props = {
  params: Promise<{ locale: string }>
  searchParams: Promise<{
    sortBy?: SortOptions
    page?: string
    [key: string]: string | string[] | undefined
  }>
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale } = await props.params
  return generateProductsMetadata(locale, await props.searchParams)
}

/** All products, with the same filters, sorting and pagination as a category. */
export default async function ProductsPage(props: Props) {
  const { locale } = await props.params
  const { sortBy, page, ...filterParams } = await props.searchParams
  const jsonLd = await generateProductsJsonLd(locale)
  const tBreadcrumbs = await getTranslations("Common.Breadcrumbs")

  return (
    <div>
      <JsonLd id="products-jsonld" data={jsonLd} />
      <BreadcrumbsNavigation title="products" hideMainTitle />
      <div className="container">
        <StoreTemplate
          header={
            <h1 className="heading2 text-left py-5">{tBreadcrumbs("products")}</h1>
          }
          sortBy={sortBy}
          page={page}
          filterParams={filterParams}
        />
      </div>
    </div>
  )
}
