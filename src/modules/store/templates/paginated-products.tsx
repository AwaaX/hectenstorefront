import { listProducts, listProductsWithSort } from "@lib/data/products"
import { getFacets } from "@lib/data/facets"
import { toHandles, withParams } from "@lib/util/facet-params"
import { getLocale } from "@lib/data/locale-actions"
import { extractCountryCode } from "@lib/util/locale"
import { sortProducts } from "@lib/util/sort-products"
import { listCategories } from "@lib/data/categories"
import { listProductOptions } from "@lib/data/options"
import { PRODUCT_CARD_FIELDS } from "@lib/data/product-fields"
import { buildProductListEcommercePayload } from "@lib/analytics"
import AnalyticsEvent from "@modules/analytics/components/event"
import { ProductsListingsPage } from "@modules/common/components/swh/sliders"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import { convertSlugsToIds } from "@lib/util/option-slug-mapper"
import { getMenu } from "@lib/data/menus"
import { HttpTypes } from "@medusajs/types"

const PRODUCT_LIMIT = 12

type PaginatedProductsParams = {
  limit: number
  fields: string
  collection_id?: string[]
  category_id?: string[]
  id?: string[]
  order?: string
  option_value_id?: string[]
}

export default async function PaginatedProducts({
  sortBy,
  page,
  collectionId,
  categoryId,
  categoryHandle,
  productsIds,
  filterParams,
  header,
  footer,
}: {
  header?: React.ReactNode
  footer?: React.ReactNode
  sortBy?: SortOptions
  page: number
  collectionId?: string
  categoryId?: string
  categoryHandle?: string
  productsIds?: string[]
  filterParams?: Record<string, string | string[] | undefined>
}) {
  const queryParams: PaginatedProductsParams = {
    limit: PRODUCT_LIMIT,
    fields: PRODUCT_CARD_FIELDS,
  }

  if (collectionId) {
    queryParams["collection_id"] = [collectionId]
  }

  if (categoryId) {
    queryParams["category_id"] = [categoryId]
  }

  if (productsIds) {
    queryParams["id"] = productsIds
  }

  if (sortBy === "created_at") {
    queryParams["order"] = "created_at"
  }

  // Filters, counts and the page's product ids come from the facet module
  // (GET /store/facets); the cards from /store/products by id, so prices stay
  // Medusa's own. Price sorting orders the page in hand, as before.
  // Filter URLs are in the shop's language (?colour=white); the facet module
  // wants its own handles (?couleur=blanc). The listing's unfiltered facets
  // (cached) give the names to translate them back.
  const NOT_FILTERS = new Set(["page", "sortBy", "q", "query"])
  const hasFilters = Object.keys(filterParams ?? {}).some((k) => !NOT_FILTERS.has(k))
  const baseFacets = hasFilters
    ? await getFacets({ categoryId, collectionId, productIds: productsIds, limit: 1, offset: 0 })
    : null
  const facetParams =
    filterParams && baseFacets ? toHandles(filterParams, baseFacets.facets) : filterParams

  const [facetsResponse, categories] = await Promise.all([
    getFacets({
      categoryId,
      collectionId,
      productIds: productsIds,
      filterParams: facetParams,
      order: "-created_at",
      limit: PRODUCT_LIMIT,
      offset: (Math.max(page, 1) - 1) * PRODUCT_LIMIT,
    }),
    listCategories({ fields: "name,handle,rank,parent_category_id,parent_category.handle,metadata" }).catch((error) => {
      console.error("Failed to fetch categories:", error)
      return []
    }),
  ])

  let products: HttpTypes.StoreProduct[] = []
  let count = 0
  // Legacy option filters, only when the facet route can't be reached.
  let productOptions: HttpTypes.StoreProductOption[] = []

  if (facetsResponse) {
    count = facetsResponse.count
    const ids = facetsResponse.product_ids
    if (ids.length) {
      const countryCode = extractCountryCode(await getLocale())
      const { response } = await listProducts({
        pageParam: 1,
        queryParams: { id: ids, limit: ids.length, fields: PRODUCT_CARD_FIELDS },
        countryCode,
      })
      const position = new Map(ids.map((id, index) => [id, index]))
      products = [...response.products].sort(
        (a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0)
      )
      if (sortBy === "price_asc" || sortBy === "price_desc") {
        products = sortProducts(products, sortBy)
      }
    }
  } else {
    productOptions = await listProductOptions()

    // Convert slug-based filter params to ID-based params
    // Format in URL: size=large,medium (slug-based, SEO-friendly)
    // Format for API: option_value_id=valueId1,valueId2 (ID-based)
    if (filterParams && productOptions.length > 0) {
      const idParams = convertSlugsToIds(filterParams, productOptions)
      Object.entries(idParams).forEach(([paramKey, paramValue]) => {
        if (paramKey.startsWith("option_")) {
          const valueIds = paramValue.split(",")
          if (queryParams.option_value_id) {
            queryParams.option_value_id.push(...valueIds)
          } else {
            queryParams.option_value_id = valueIds
          }
        }
      })
    }

    const { response } = await listProductsWithSort({
      page,
      queryParams,
      sortBy,
    })
    products = response.products
    count = response.count
  }

  // The category's sidebar menu (Menus in the admin), else its nearest
  // ancestor's; the all-products page (no category, collection or id list)
  // has its own, as on hecten.com. None -> the sidebar lists categories itself
  const sidebarMenuHandle = categoryId
    ? findSidebarMenuHandle(categories, categoryId)
    : !collectionId && !productsIds
      ? ALL_PRODUCTS_SIDEBAR_MENU
      : null
  const sidebarMenu = sidebarMenuHandle ? await getMenu(sidebarMenuHandle) : null

  const totalPages = Math.ceil(count / PRODUCT_LIMIT)
  const listName = "Store product list"

  return (
    <>
      <AnalyticsEvent
        eventName="view_item_list"
        ecommerce={buildProductListEcommercePayload({
          listName,
          products,
        })}
      />
      <ProductsListingsPage
        sortBy={sortBy}
        products={products}
        page={page}
        totalPages={totalPages}
        totalProducts={count}
        productsPerPage={PRODUCT_LIMIT}
        productOptions={productOptions}
        facets={facetsResponse ? withParams(facetsResponse.facets) : null}
        categories={categories}
        currentCategoryHandle={categoryHandle}
        currentCategoryId={categoryId}
        header={header}
        sidebarMenu={sidebarMenu}
        footer={footer}
      />
    </>
  )
}

/** Sidebar menu of the all-products page (Menus in the admin) */
const ALL_PRODUCTS_SIDEBAR_MENU = "sidebar-produits"

/** `metadata.sidebar_menu` of the category, else of its nearest ancestor that has one. */
function findSidebarMenuHandle(
  categories: HttpTypes.StoreProductCategory[],
  categoryId?: string
): string | null {
  const byId = new Map(categories.map((c) => [c.id, c]))
  const seen = new Set<string>()
  for (
    let c = categoryId ? byId.get(categoryId) : undefined;
    c && !seen.has(c.id);
    c = c.parent_category_id ? byId.get(c.parent_category_id) : undefined
  ) {
    seen.add(c.id)
    const handle = c.metadata?.sidebar_menu
    if (typeof handle === "string" && handle.trim()) return handle.trim()
  }
  return null
}
