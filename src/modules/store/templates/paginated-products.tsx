import { listProductsWithSort } from "@lib/data/products"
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

  // Options and categories don't depend on each other or on the product query.
  const [productOptions, categories] = await Promise.all([
    listProductOptions(),
    listCategories({ fields: "name,handle,rank,parent_category_id,parent_category.handle,metadata" }).catch((error) => {
      console.error("Failed to fetch categories:", error)
      return []
    }),
  ])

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

  const {
    response: { products, count },
  } = await listProductsWithSort({
    page,
    queryParams,
    sortBy,
  })

  // The category's sidebar menu (Menus in the admin), else its nearest
  // ancestor's; none -> the sidebar lists categories by itself
  const sidebarMenuHandle = findSidebarMenuHandle(categories, categoryId)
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
