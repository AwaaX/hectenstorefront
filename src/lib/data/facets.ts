"use server"

import { sdk } from "@lib/config"
import type { StoreFacetsResponse } from "types/facets"

/** Query parameters of the listing page that are not filters. */
const NON_FILTER_PARAMS = new Set(["page", "sortBy", "q", "query"])

/**
 * The listing page's filters, their counts and one page of product ids
 * (backend facet module, GET /store/facets). Filter selections are passed
 * through from the page URL as-is: `?color=blue,green&size=6-years`.
 *
 * Returns null when the route can't be reached (e.g. a backend without the
 * facet module), so the caller can fall back to the plain product list.
 */
export const getFacets = async ({
  categoryId,
  collectionId,
  productIds,
  filterParams,
  order = "-created_at",
  limit,
  offset,
  locale,
}: {
  categoryId?: string
  collectionId?: string
  productIds?: string[]
  filterParams?: Record<string, string | string[] | undefined>
  order?: "created_at" | "-created_at" | "title" | "-title"
  limit: number
  offset: number
  /** Filter names and labels in this locale instead of the request's. */
  locale?: string
}): Promise<StoreFacetsResponse | null> => {
  const query: Record<string, string | number | string[]> = { order, limit, offset }
  if (categoryId) query.category_id = categoryId
  if (collectionId) query.collection_id = collectionId
  if (productIds) query.id = productIds.length ? productIds.join(",") : "none"
  for (const [key, value] of Object.entries(filterParams ?? {})) {
    if (NON_FILTER_PARAMS.has(key) || key in query || value === undefined) continue
    const joined = Array.isArray(value) ? value.join(",") : value
    if (joined) query[key] = joined
  }

  try {
    return await sdk.client.fetch<StoreFacetsResponse>("/store/facets", {
      method: "GET",
      query,
      ...(locale && { headers: { "x-medusa-locale": locale } }),
      next: { revalidate: 60 },
    })
  } catch (error) {
    console.error("Failed to fetch facets:", error)
    return null
  }
}
