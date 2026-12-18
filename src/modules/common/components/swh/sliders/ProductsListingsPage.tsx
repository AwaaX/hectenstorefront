"use client"
import React, { useState, useCallback, useMemo, useTransition } from "react"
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
import type { StoreFacet } from "types/facets"
import FacetFilters from "../filters/FacetFilters"
import NavigationOverlay from "@modules/common/components/navigation-overlay"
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
  /** Product options for filtering (legacy: only when `facets` is null) */
  productOptions?: HttpTypes.StoreProductOption[]
  /** Filters from the facet module; null when the facet route can't be reached */
  facets?: StoreFacet[] | null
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
  facets = null,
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
  // Filter / sort navigations: the page blurs with a progress bar meanwhile.
  const [isNavigating, startNavigation] = useTransition()

  // 1-based: page 1 shows "1 to 12" (0 when there are no products)
  const FromProductNo = products.length ? 12 * (page - 1) + 1 : 0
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
      startNavigation(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }))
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
    startNavigation(() => router.push(`${pathname}?${params.toString()}`))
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

  // Applied filter choices (facet module), shown as removable chips by the
  // result count.
  const appliedChips = useMemo(
    () =>
      (facets ?? []).flatMap((facet) =>
        facet.items
          .filter((item) => item.selected)
          .map((item) => ({
            facet: facet.handle,
            facetTitle: facet.title,
            item: item.handle,
            label: item.label,
          }))
      ),
    [facets]
  )

  // Source values of the applied filters: cards show the matching variant's photo
  const filterValues = useMemo(
    () =>
      (facets ?? []).flatMap((facet) =>
        facet.items.filter((item) => item.selected).flatMap((item) => item.values)
      ),
    [facets]
  )

  const removeChip = useCallback(
    (facetHandle: string, itemHandle: string) => {
      const facet = (facets ?? []).find((f) => f.handle === facetHandle)
      if (!facet) return
      // The URL names filters and choices in the shop's language (?colour=white)
      const key = facet.param ?? facet.handle
      const next = facet.items
        .filter((i) => i.selected && i.handle !== itemHandle)
        .map((i) => i.param ?? i.handle)
      const params = new URLSearchParams(searchParams)
      params.delete(facet.handle)
      if (next.length) params.set(key, next.join(","))
      else params.delete(key)
      params.set("page", "1")
      startNavigation(() => router.push(`${pathname}?${params.toString()}`, { scroll: false }))
    },
    [facets, searchParams, pathname, router]
  )

  // One chip per applied choice, styled like the Sort button (white, thin
  // border, rounded-lg); the filter name is muted so many chips still scan.
  // They sit in their own row under the toolbar and wrap as they grow.
  const appliedFilters =
    activeFiltersCount > 0 ? (
      <div className="flex flex-wrap items-center gap-2 pb-4" aria-label={t("filters")}>
        {appliedChips.map((chip) => (
          <span
            key={`${chip.facet}:${chip.item}`}
            className="inline-flex items-center gap-2 h-9 pl-3 pr-1.5 rounded-lg border border-line bg-white text-sm"
          >
            <span className="text-gray-500">{chip.facetTitle}:</span>
            <span className="font-medium text-[#111]">{chip.label}</span>
            <button
              type="button"
              onClick={() => removeChip(chip.facet, chip.item)}
              aria-label={`${t("removeFilter")}: ${chip.facetTitle} ${chip.label}`}
              className="flex h-6 w-6 items-center justify-center rounded-md text-gray-500 transition-colors hover:bg-[#111] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ff9a3c]"
            >
              <svg viewBox="0 0 16 16" aria-hidden className="h-3 w-3" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </span>
        ))}
        <button
          type="button"
          onClick={handleClearAll}
          className="h-9 px-2 text-sm font-medium text-gray-600 underline underline-offset-4 decoration-gray-300 transition-colors hover:text-[#ff9a3c] hover:decoration-[#ff9a3c]"
        >
          {t("clearAll")}
        </button>
      </div>
    ) : null

  // Where the Sort / Filter bar sticks. From lg up: under the 60px category
  // bar. Below lg the site header (#header) is itself sticky and taller
  // (logo row + search row), so track its height, as the product page tabs do.
  const [toolbarTop, setToolbarTop] = useState<number | null>(null)
  React.useEffect(() => {
    const header = document.getElementById("header")
    const mq = window.matchMedia("(max-width: 1023.98px)")
    const update = () => setToolbarTop(mq.matches && header ? header.offsetHeight : 60)
    update()
    const ro = header ? new ResizeObserver(update) : null
    if (header) ro?.observe(header)
    mq.addEventListener("change", update)
    return () => {
      ro?.disconnect()
      mq.removeEventListener("change", update)
    }
  }, [])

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

    {/* Filters from the facet module (Products -> Filters in the admin) */}
    {facets && <FacetFilters facets={facets} />}

    {/* Legacy option filters, only when the facet route can't be reached */}
    {!facets && productOptions && productOptions.length > 0 && (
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

    {categories.length === 0 && productOptions.length === 0 && !facets?.length && (
      <p className="text-sm text-gray-500">No filters available</p>
    )}
  </div>
  )

  return (
    <div className="lg:flex lg:items-start lg:gap-10">
      <NavigationOverlay active={isNavigating} label={t("filters")} />
      {/* Filters sidebar, large screens only (the drawer serves smaller ones) */}
      <aside
        className="hidden lg:block w-[270px] shrink-0 sticky top-[80px] max-h-[calc(100vh-100px)] overflow-y-auto overscroll-contain pr-1 pt-[11px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={t("filters")}
      >
        {filterContent}
      </aside>

      <div className="flex-1 min-w-0">
      {header && <div className="listing-header">{header}</div>}
      {/* Results Header: Sort / Filter on the left, result count on the right */}
      <div
        className="filter-heading flex items-center justify-between md:gap-5 flex-wrap z-20 bg-white top-[60px] sticky"
        style={toolbarTop !== null ? { top: toolbarTop } : undefined}
      >
        <div className="left flex items-center gap-3 max-sm:w-full">
          <div className="choose-layout flex items-center gap-2 max-sm:w-full">
            <StickyFilterBar
              onSortClick={() => setIsSortPanelOpen(true)}
              onFilterClick={() => setIsFilterPanelOpen(true)}
              filterButtonClassName="lg:hidden"
              activeFiltersCount={activeFiltersCount}
              sortLabel={selectedValue || undefined}
              sortTitle={tSort("title")}
              // Phones keep the side panel; larger screens get a dropdown.
              sortMenu={
                isMobile ? undefined : (
                  <SortProducts
                    sortBy={(sortBy as SortOptions) || "created_at"}
                    setQueryParams={setQueryParams}
                  />
                )
              }
            />
          </div>
        </div>
        <div className="max-sm:hidden right flex has-line items-center flex-wrap gap-5">
          <div className="total-product text-secondary text-[14px] leading-[21px]">
            {t("showingResults", {
              from: FromProductNo,
              to: ToProductNo,
              total: totalProducts,
            })}
          </div>
        </div>
      </div>

      {appliedFilters}
      <div className="sm:hidden right flex has-line items-center justify-end flex-wrap gap-5">
        <div className="total-product text-secondary text-[14px] leading-[21px]">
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
        title={tSort("title")}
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
        title={t("filters")}
        isMobile={isMobile}
        onClearAll={handleClearAll}
      >
        {filterContent}
      </ResponsiveFilterPanel>

      <ul
        // Room below the last row when there's no pagination (which has its own)
        className={`${totalPages > 1 ? "" : "mb-12 md:mb-16"} grid mt-3 xl:grid-cols-4 sm:grid-cols-3 grid-cols-2 sm:gap-[30px] gap-[20px] w-full gap-x-6 gap-y-8`}
        data-testid="products-list"
      >
        {products.map((p) => {
          return (
            <li key={p.id}>
              <ProductGridCard data={p} type="grid" filterValues={filterValues} />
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

  // Links in a list; headings as sections (a heading may hold further
  // headings, as on the all-products page: "Nos collections" > "Vanity" > links)
  const renderItems = (items: StoreMenuItem[], depth: number): React.ReactNode[] => {
    const out: React.ReactNode[] = []
    let links: StoreMenuItem[] = []
    const flush = () => {
      if (links.length) {
        out.push(
          <ul key={`links-${links[0].id}`} className="space-y-3">
            {links.map(link)}
          </ul>
        )
        links = []
      }
    }
    items.forEach((item, index) => {
      if (isLink(item)) {
        links.push(item)
        return
      }
      if (item.type !== "heading") return
      flush()
      const isTitle = depth === 0 && index === 0
      out.push(
        <div key={item.id} className={isTitle ? undefined : "mt-7 first:mt-0"}>
          {isTitle ? (
            <h3 className="text-[15px] font-semibold tracking-[0.5px] mb-4 text-black">
              {item.label}
            </h3>
          ) : (
            <h4 className="text-[13px] font-semibold uppercase tracking-[1px] mb-3 text-[#777]">
              {item.label}
            </h4>
          )}
          {renderItems(item.children, depth + 1)}
        </div>
      )
    })
    flush()
    return out
  }

  return (
    <nav aria-label={menu.items.find((i) => i.type === "heading")?.label ?? menu.name}>
      {renderItems(menu.items, 0)}
    </nav>
  )
}

export default ProductsListingsPage
