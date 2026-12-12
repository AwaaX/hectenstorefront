"use client"
import React, { useState, useCallback, useMemo } from "react"
import { useTranslations } from "next-intl"
import { Pagination } from "@modules/store/components/pagination"
import StickyFilterBar from "@modules/store/components/sticky-filter-bar"
import ResponsiveFilterPanel from "@modules/store/components/responsive-filter-panel"
import SortProducts from "@modules/store/components/refinement-list/sort-products"
// Use Next's usePathname (the real browser path, locale prefix included), not
// next-intl's, which returns the internal template "/[...category]" on
// category pages. It pairs with Next's router, which pushes the href as-is.
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import ProductGridCard from "../product-previews/ProductGridCard"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { HttpTypes } from "@medusajs/types"
import type { StoreMenu, StoreMenuItem } from "types/menu"
import { SortOptions } from "@modules/store/components/refinement-list/sort-products"
import {
  createOptionSlugMappings,
  generateSlug,
} from "@lib/util/option-slug-mapper"
import {
  formatSizeString,
  getColorSwatch,
  getTranslatedGenderValue,
  getOptionLabel,
  getOptionValueLabels,
} from "@lib/util/product-options"

const sortOptions: SortOptions[] = ["created_at", "price_asc", "price_desc"]

/** Props for ProductsListingsPage component */
interface ProductsListingsPageProps {
  /** Current sort option */
  sortBy?: string
  /** Array of products to display */
  products: HttpTypes.StoreProduct[]
  /** Current page number */
  page: number
  /** Total number of pages */
  totalPages: number
  /** Total number of products */
  totalProducts: number
  /** Number of products per page */
  productsPerPage: number
  /** Product options for filtering */
  productOptions?: HttpTypes.StoreProductOption[]
  /** Product categories */
  categories?: HttpTypes.StoreProductCategory[]
  /** Handle of the category currently being viewed, if any (e.g. on a category page) */
  currentCategoryHandle?: string
  /** Id of the category currently being viewed (preferred over the handle, which can repeat across parents) */
  currentCategoryId?: string
  /** Page title and intro shown above Sort, in the product column (beside the filters sidebar) */
  header?: React.ReactNode
  /** The category's sidebar menu (backend menu module); replaces the automatic category list */
  sidebarMenu?: StoreMenu | null
  /** Content after the pagination, in the product column (e.g. the category's long description) */
  footer?: React.ReactNode
}

/**
 * Products listing page with grid display and pagination
 * Shows products with sorting, filtering, and pagination controls
 */
const ProductsListingsPage = ({
  sortBy,
  products,
  page,
  totalPages,
  totalProducts,
  productOptions = [],
  categories = [],
  currentCategoryHandle,
  currentCategoryId,
  header,
  footer,
  sidebarMenu,
}: ProductsListingsPageProps) => {
  const t = useTranslations("Store")
  const tSort = useTranslations("Store.Sort")
  const tProduct = useTranslations("Product.Actions")
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [isSortPanelOpen, setIsSortPanelOpen] = useState(false)
  const [isFilterPanelOpen, setIsFilterPanelOpen] = useState(false)
  const [isMobile, setIsMobile] = useState(false)

  const FromProductNo = 12 * (page - 1)
  const ToProductNo = products.length + 12 * (page - 1)

  const selectedValue =
    sortBy && sortOptions.includes(sortBy as SortOptions)
      ? tSort(sortBy as SortOptions)
      : null

  // Set query params function for sort
  const setQueryParams = useCallback(
    (name: string, value: string) => {
      const params = new URLSearchParams(searchParams)
      params.set(name, value)
      params.set("page", "1") // Reset to first page when sorting changes
      router.push(`${pathname}?${params.toString()}`)
      setIsSortPanelOpen(false)
    },
    [searchParams, pathname, router]
  )

  // Categories shown in the filters, relative to the page being viewed:
  //   - a category with children: itself ("View all") and its children
  //   - a category without children: its parent and the parent's children
  //     (the current one highlighted)
  //   - no category (all products), or a lone top-level one: the top level
  const categoryNav = useMemo(() => {
    const byId = new Map(categories.map((c) => [c.id, c]))
    const byRank = (list: HttpTypes.StoreProductCategory[]) =>
      [...list].sort(
        (a, b) =>
          (a.rank ?? 0) - (b.rank ?? 0) ||
          (a.name ?? "").localeCompare(b.name ?? "")
      )
    const childrenOf = (id: string | null) =>
      byRank(categories.filter((c) => (c.parent_category_id ?? null) === id))

    // Full path of a category, walking its parents ("trousse-toilette/homme")
    const segmentsOf = (category: HttpTypes.StoreProductCategory) => {
      const segments: string[] = []
      for (
        let c: HttpTypes.StoreProductCategory | undefined = category;
        c;
        c = c.parent_category_id ? byId.get(c.parent_category_id) : undefined
      ) {
        if (c.handle) segments.unshift(...c.handle.split("/").filter(Boolean))
      }
      return segments
    }

    const current =
      (currentCategoryId && byId.get(currentCategoryId)) ||
      (currentCategoryHandle
        ? categories.find((c) => c.handle === currentCategoryHandle)
        : undefined)

    let base: HttpTypes.StoreProductCategory | undefined
    if (current) {
      if (childrenOf(current.id).length) base = current
      else if (current.parent_category_id)
        base = byId.get(current.parent_category_id)
    }
    const items = base ? childrenOf(base.id) : childrenOf(null)

    // "Trousses de toilette homme" under "Trousses de toilette" -> "Homme"
    const shortName = (category: HttpTypes.StoreProductCategory) => {
      const name = category.name ?? ""
      const prefix = base?.name?.trim()
      if (prefix && name.toLowerCase().startsWith(prefix.toLowerCase() + " ")) {
        const rest = name.slice(prefix.length).trim()
        return rest.charAt(0).toUpperCase() + rest.slice(1)
      }
      return name
    }

    return {
      base,
      parent: base?.parent_category_id
        ? byId.get(base.parent_category_id)
        : undefined,
      items,
      currentId: current?.id,
      segmentsOf,
      shortName,
    }
  }, [categories, currentCategoryHandle, currentCategoryId])

  // Create slug mappings from product options
  const slugMappings = useMemo(
    () => createOptionSlugMappings(productOptions),
    [productOptions]
  )

  // Handle product option filter changes using SEO-friendly slugs
  const handleOptionSelect = useCallback(
    (optionId: string, valueId: string, isChecked: boolean) => {
      const params = new URLSearchParams(searchParams)

      // Convert option ID to slug for URL
      const optionSlug = slugMappings.optionIdToSlug.get(optionId)
      if (!optionSlug) return // Option not found

      // Convert value ID to slug
      const valueSlug = slugMappings.valueIdToSlug.get(valueId)
      if (!valueSlug) return // Value not found

      const currentValues =
        params.get(optionSlug)?.split(",").filter(Boolean) || []

      if (isChecked) {
        if (!currentValues.includes(valueSlug)) {
          currentValues.push(valueSlug)
        }
      } else {
        const index = currentValues.indexOf(valueSlug)
        if (index > -1) {
          currentValues.splice(index, 1)
        }
      }

      if (currentValues.length > 0) {
        params.set(optionSlug, currentValues.join(","))
      } else {
        params.delete(optionSlug)
      }

      params.set("page", "1") // Reset to first page when filtering changes
      router.push(`${pathname}?${params.toString()}`)
    },
    [searchParams, pathname, router, slugMappings]
  )

  // Clear all filters
  const handleClearAll = useCallback(() => {
    const params = new URLSearchParams()
    params.set("page", "1")
    // Keep sortBy if it exists
    if (searchParams.has("sortBy")) {
      params.set("sortBy", searchParams.get("sortBy") || "created_at")
    }
    router.push(`${pathname}?${params.toString()}`)
  }, [searchParams, pathname, router])

  // Count active filters (all search params except sortBy and page)
  const activeFiltersCount = useMemo(() => {
    let count = 0
    searchParams.forEach((value, key) => {
      if (key !== "sortBy" && key !== "page") {
        count++
      }
    })
    return count
  }, [searchParams])

  // Detect mobile on mount and resize
  React.useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
      // From lg up the filters live in the sidebar, not in the drawer
      if (window.innerWidth >= 1024) setIsFilterPanelOpen(false)
    }
    checkMobile()
    window.addEventListener("resize", checkMobile)
    return () => window.removeEventListener("resize", checkMobile)
  }, [])

  // Shared by the desktop sidebar and the tablet / phone drawer
  const filterContent = (
  <div className="space-y-6">
    {/* Categories: the category's sidebar menu when it has one (as on
        hecten.com), else the current category's branch (see categoryNav) */}
    {sidebarMenu ? (
      <SidebarMenu menu={sidebarMenu} currentCategoryId={categoryNav.currentId} />
    ) : (categoryNav.base || categoryNav.items.length > 0) && (
      <nav aria-label={categoryNav.base?.name ?? t("categories")}>
        {categoryNav.parent && (
          <LocalizedClientLink
            href={{
              pathname: "/[...category]",
              params: { category: categoryNav.segmentsOf(categoryNav.parent) },
            }}
            className="inline-block mb-3 text-[13px] text-gray-600 hover:text-black"
          >
            ← {categoryNav.parent.name}
          </LocalizedClientLink>
        )}
        <h3 className="text-[15px] font-semibold tracking-[0.5px] mb-4 text-black">
          {categoryNav.base?.name ?? t("categories")}
        </h3>
        <ul className="space-y-3">
          {categoryNav.base && (
            <li>
              <LocalizedClientLink
                href={{
                  pathname: "/[...category]",
                  params: { category: categoryNav.segmentsOf(categoryNav.base) },
                }}
                aria-current={
                  categoryNav.currentId === categoryNav.base.id ? "page" : undefined
                }
                className={`text-[15px] underline underline-offset-2 duration-200 ${
                  categoryNav.currentId === categoryNav.base.id
                    ? "text-[#ff9a3c]"
                    : "text-[#111] hover:text-[#ff9a3c]"
                }`}
              >
                {t("viewAll")}
              </LocalizedClientLink>
            </li>
          )}
          {categoryNav.items.map((category) => {
            const isCurrent = categoryNav.currentId === category.id
            return (
              <li key={category.id}>
                <LocalizedClientLink
                  href={{
                    pathname: "/[...category]",
                    params: { category: categoryNav.segmentsOf(category) },
                  }}
                  aria-current={isCurrent ? "page" : undefined}
                  className={`text-[15px] font-medium underline underline-offset-2 duration-200 ${
                    isCurrent
                      ? "text-[#ff9a3c]"
                      : "text-[#111] hover:text-[#ff9a3c]"
                  }`}
                >
                  {categoryNav.shortName(category)}
                </LocalizedClientLink>
              </li>
            )
          })}
        </ul>
      </nav>
    )}

    {/* Product Options Filter - Chip Style */}
    {productOptions && productOptions.length > 0 && (
      <div className="space-y-6">
        {productOptions.map((option) => {
          const hasValues = option.values && option.values.length > 0
          const optionSlug = slugMappings.optionIdToSlug.get(option.id)
          // Translate option title (Gender, Size, Color)
          const translatedOptionTitle = getOptionLabel(option, tProduct)
          const valueLabels = getOptionValueLabels(option)

          return (
            <div
              key={option.id}
              className="border-t border-gray-200 pt-6"
            >
              <h3 className="text-base font-semibold mb-4 capitalize text-black">
                {translatedOptionTitle}
              </h3>
              {hasValues && optionSlug ? (
                <div className="flex flex-wrap gap-3">
                  {option.values!.map((value) => {
                    const valueSlug = slugMappings.valueIdToSlug.get(
                      value.id
                    )
                    const currentValues =
                      searchParams
                        .get(optionSlug)
                        ?.split(",")
                        .filter(Boolean) || []
                    const isSelected = valueSlug
                      ? currentValues.includes(valueSlug)
                      : false

                    // Format display value based on option type
                    let displayValue = value.value
                    const lowerOptionTitle = option.title.toLowerCase()

                    if (lowerOptionTitle === "size") {
                      // Short sizes ("3-4M") read the same everywhere
                      const short = formatSizeString(value.value)
                      displayValue =
                        short !== value.value
                          ? short
                          : valueLabels.get(value.value) ?? short
                    } else if (valueLabels.has(value.value)) {
                      displayValue = valueLabels.get(value.value)!
                    } else if (lowerOptionTitle === "gender") {
                      displayValue = getTranslatedGenderValue(
                        value.value,
                        tProduct
                      )
                    }

                    // Colours render as a swatch instead of their name
                    const swatch =
                      lowerOptionTitle === "color" ||
                      lowerOptionTitle === "colour"
                        ? getColorSwatch(value.value)
                        : null

                    if (valueSlug && swatch) {
                      return (
                        <button
                          key={value.id}
                          type="button"
                          onClick={() =>
                            handleOptionSelect(
                              option.id,
                              value.id,
                              !isSelected
                            )
                          }
                          title={displayValue}
                          aria-label={displayValue}
                          aria-pressed={isSelected}
                          className={`w-9 h-9 rounded-full border border-gray-300 transition-all duration-200 ${
                            isSelected
                              ? "ring-2 ring-black ring-offset-2"
                              : "hover:ring-2 hover:ring-gray-400 hover:ring-offset-2"
                          }`}
                          style={{ backgroundColor: swatch }}
                        />
                      )
                    }

                    return valueSlug ? (
                      <button
                        key={value.id}
                        onClick={() =>
                          handleOptionSelect(
                            option.id,
                            value.id,
                            !isSelected
                          )
                        }
                        className={`px-4 py-2 rounded-lg border-2 text-sm font-medium transition-all duration-200 capitalize ${
                          isSelected
                            ? "bg-gray-300 border-gray-300 text-black"
                            : "bg-white border-gray-200 text-gray-800 hover:border-gray-400"
                        }`}
                      >
                        {displayValue}
                      </button>
                    ) : null
                  })}
                </div>
              ) : (
                <p className="text-sm text-gray-400">
                  No values available
                </p>
              )}
            </div>
          )
        })}
      </div>
    )}

    {categories.length === 0 && productOptions.length === 0 && (
      <p className="text-sm text-gray-500">No filters available</p>
    )}
  </div>
  )

  return (
    <div className="lg:flex lg:items-start lg:gap-10">
      {/* Filters sidebar, large screens only (the drawer serves smaller ones) */}
      <aside
        className="hidden lg:block w-[260px] shrink-0 sticky top-[80px] max-h-[calc(100vh-100px)] overflow-y-auto pr-2 pt-7"
        aria-label={t("filters")}
      >
        {activeFiltersCount > 0 && (
          <div className="flex justify-end mb-5">
            <button
              type="button"
              onClick={handleClearAll}
              className="text-sm text-gray-600 underline hover:text-black"
            >
              Clear All
            </button>
          </div>
        )}
        {filterContent}
      </aside>

      <div className="flex-1 min-w-0">
      {header && <div className="listing-header">{header}</div>}
      {/* Results Header: Sort / Filter on the left, result count on the right */}
      <div className="filter-heading flex items-center justify-between md:gap-5 flex-wrap z-20 bg-white top-[60px] sticky">
        <div className="left flex items-center gap-3">
          <div className="choose-layout flex items-center gap-2">
            <StickyFilterBar
              onSortClick={() => setIsSortPanelOpen(true)}
              onFilterClick={() => setIsFilterPanelOpen(true)}
              filterButtonClassName="lg:hidden"
              activeFiltersCount={activeFiltersCount}
              sortLabel={selectedValue || undefined}
            />
          </div>
        </div>
        <div className="max-sm:hidden right flex has-line items-center flex-wrap gap-5">
          <div className="total-product text-secondary body1">
            {t("showingResults", {
              from: FromProductNo,
              to: ToProductNo,
              total: totalProducts,
            })}
          </div>
        </div>
      </div>

      <div className="sm:hidden right flex has-line items-center justify-end flex-wrap gap-5">
        <div className="total-product text-secondary body1">
          {t("showingResults", {
            from: FromProductNo,
            to: ToProductNo,
            total: totalProducts,
          })}
        </div>
      </div>

      {/* Sort Panel */}
      <ResponsiveFilterPanel
        isOpen={isSortPanelOpen}
        onClose={() => setIsSortPanelOpen(false)}
        title="Sort"
        isMobile={isMobile}
      >
        <SortProducts
          sortBy={(sortBy as SortOptions) || "created_at"}
          setQueryParams={setQueryParams}
        />
      </ResponsiveFilterPanel>

      {/* Filter Panel */}
      <ResponsiveFilterPanel
        isOpen={isFilterPanelOpen}
        onClose={() => setIsFilterPanelOpen(false)}
        title="Filters"
        isMobile={isMobile}
        onClearAll={handleClearAll}
      >
        {filterContent}
      </ResponsiveFilterPanel>

      <ul
        className="grid mt-7 xl:grid-cols-4 sm:grid-cols-3 grid-cols-2 sm:gap-[30px] gap-[20px] w-full gap-x-6 gap-y-8"
        data-testid="products-list"
      >
        {products.map((p) => {
          return (
            <li key={p.id}>
              <ProductGridCard data={p} type="grid" />
            </li>
          )
        })}
      </ul>
      {totalPages > 1 && (
        <Pagination
          data-testid="product-pagination"
          page={page}
          totalPages={totalPages}
        />
      )}
      {footer && <div className="listing-footer">{footer}</div>}
      </div>
    </div>
  )
}

/**
 * A category sidebar menu: the first heading is the section title, later
 * headings ("By type", "For who?") label their group of links. The link of the
 * category being viewed is highlighted.
 */
const SidebarMenu = ({
  menu,
  currentCategoryId,
}: {
  menu: StoreMenu
  currentCategoryId?: string
}) => {
  const link = (item: StoreMenuItem) => {
    const isCurrent = !!currentCategoryId && item.category?.id === currentCategoryId
    return (
      <li key={item.id}>
        <LocalizedClientLink
          href={{
            pathname: "/[...category]",
            params: { category: item.category!.handle_path },
          }}
          title={item.title ?? undefined}
          aria-current={isCurrent ? "page" : undefined}
          className={`text-[15px] font-medium underline underline-offset-2 duration-200 ${
            isCurrent ? "text-[#ff9a3c]" : "text-[#111] hover:text-[#ff9a3c]"
          }`}
        >
          {item.label}
        </LocalizedClientLink>
      </li>
    )
  }
  const isLink = (item: StoreMenuItem) =>
    item.type === "category" && !!item.category?.handle_path.length

  return (
    <nav aria-label={menu.items.find((i) => i.type === "heading")?.label ?? menu.name}>
      {menu.items.map((item, index) =>
        item.type === "heading" ? (
          <div key={item.id} className={index > 0 ? "mt-7" : undefined}>
            {index === 0 ? (
              <h3 className="text-[15px] font-semibold tracking-[0.5px] mb-4 text-black">
                {item.label}
              </h3>
            ) : (
              <h4 className="text-[13px] font-semibold uppercase tracking-[1px] mb-3 text-[#777]">
                {item.label}
              </h4>
            )}
            <ul className="space-y-3">{item.children.filter(isLink).map(link)}</ul>
          </div>
        ) : isLink(item) ? (
          <ul key={item.id} className="space-y-3 mb-3">
            {link(item)}
          </ul>
        ) : null
      )}
    </nav>
  )
}

export default ProductsListingsPage
