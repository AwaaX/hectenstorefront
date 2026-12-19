import { getFacets } from "@lib/data/facets"
import { toHandles, withParams } from "@lib/util/facet-params"
import type { StoreFacet } from "types/facets"

/**
 * Which filtered listing pages search engines may index (client's rule): only
 * a page filtered by exactly ONE colour, e.g. `/fr-fr/sapins?couleur=blanc`.
 * Any other filter, several colours, a colour plus another filter, sorting or
 * a later page is `noindex, follow` with the plain listing as canonical.
 *
 * Decided on the facet module's own handles, never on the URL's words, so it
 * holds for every locale (`?colour=white`, `?farbe=weiss`…) and for filters
 * and colours added later in the admin.
 */

/** The colour filter's handle in the facet module (same in every locale). */
export const COLOR_FACET_HANDLE = "couleur"

/** Query parameters of the listing page that are not filters. */
const NOT_FILTERS = new Set(["page", "sortBy", "q", "query"])

export type ListingFilterState =
  /** No filter applied (unknown parameters such as utm_* are ignored). */
  | { kind: "none" }
  /** One colour, nothing else: indexable, canonical to itself. */
  | { kind: "color"; itemHandle: string; label: string; param: string; value: string }
  /** Anything else that filters, sorts or paginates a filtered list. */
  | { kind: "other" }

type Query = Record<string, string | string[] | undefined>

/** The colour filter and `itemHandle` in it, with their URL names (locale of `facets`). */
const findColor = (facets: StoreFacet[], itemHandle: string) => {
  const facet = withParams(facets).find((f) => f.handle === COLOR_FACET_HANDLE)
  const item = facet?.items.find((i) => i.handle === itemHandle)
  return facet?.param && item?.param ? { facet, item } : null
}

export async function classifyListingFilters({
  categoryId,
  query,
  locale,
}: {
  categoryId: string
  query: Query
  locale: string
}): Promise<ListingFilterState> {
  const filterQuery = Object.fromEntries(
    Object.entries(query).filter(([key]) => !NOT_FILTERS.has(key))
  )
  if (!Object.keys(filterQuery).length) return { kind: "none" }

  const base = await getFacets({ categoryId, limit: 1, offset: 0, locale })
  // Facet module unreachable: not sure what this is, so keep it out of the index
  if (!base) return { kind: "other" }

  const handles = toHandles(filterQuery, base.facets)
  const known = new Set(base.facets.map((f) => f.handle))
  const applied = Object.entries(handles).filter(
    ([key, value]) => known.has(key) && value
  )
  if (!applied.length) return { kind: "none" }

  const page = query.page
  const firstPage = page === undefined || page === "1"
  if (applied.length !== 1 || applied[0][0] !== COLOR_FACET_HANDLE || !firstPage || query.sortBy) {
    return { kind: "other" }
  }

  const values = String(applied[0][1]).split(",").filter(Boolean)
  const color = values.length === 1 ? findColor(base.facets, values[0]) : null
  // An unknown colour or one with no products here is an empty page
  if (!color || color.item.count < 1) return { kind: "other" }

  return {
    kind: "color",
    itemHandle: color.item.handle,
    label: color.item.label,
    param: color.facet.param!,
    value: color.item.param!,
  }
}

/**
 * `?colour=white` for the same colour in `locale` (filter names are
 * translated), or null when that locale's listing doesn't offer it.
 */
export async function colorQueryForLocale({
  categoryId,
  itemHandle,
  locale,
}: {
  categoryId: string
  itemHandle: string
  locale: string
}): Promise<string | null> {
  const facets = await getFacets({ categoryId, limit: 1, offset: 0, locale })
  const color = facets ? findColor(facets.facets, itemHandle) : null
  if (!color) return null
  return `?${new URLSearchParams({ [color.facet.param!]: color.item.param! })}`
}
