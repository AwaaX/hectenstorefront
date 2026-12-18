import type { StoreFacet } from "types/facets"
import { slugify } from "./variant-params"

/**
 * Filter URLs in the shop's language: `?colour=white` on the English site,
 * `?couleur=blanc` on the French one. The facet module itself works with its
 * own (untranslated) handles, so the listing page translates both ways:
 *
 * - `withParams` gives each filter and choice its URL name: its title / label
 *   in the request's locale, slugified (the handle when that would clash).
 * - `toHandles` turns the page's query back into handles for GET /store/facets.
 *   Handles are accepted too, so older links (?couleur=blanc) keep working.
 */

/** Query parameters the listing page uses for something else. */
const RESERVED = new Set(["page", "sortby", "q", "query", "v_id"])

export const withParams = (facets: StoreFacet[]): StoreFacet[] => {
  const usedKeys = new Set<string>()
  return facets.map((facet) => {
    let key = slugify(facet.title)
    if (!key || RESERVED.has(key) || usedKeys.has(key)) key = facet.handle
    usedKeys.add(key)

    const usedValues = new Set<string>()
    const items = facet.items.map((item) => {
      let value = slugify(item.label)
      if (!value || usedValues.has(value)) value = item.handle
      usedValues.add(value)
      return { ...item, param: value }
    })
    return { ...facet, param: key, items }
  })
}

export const toHandles = (
  query: Record<string, string | string[] | undefined>,
  facets: StoreFacet[]
): Record<string, string | string[] | undefined> => {
  const named = withParams(facets)
  const out: Record<string, string | string[] | undefined> = {}
  for (const [key, raw] of Object.entries(query)) {
    const k = key.toLowerCase()
    const facet = named.find((f) => f.param === k) ?? named.find((f) => f.handle === key)
    if (!facet) {
      out[key] = raw
      continue
    }
    const values = (Array.isArray(raw) ? raw.join(",") : raw ?? "")
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
      .map((v) => {
        const lower = v.toLowerCase()
        return (
          facet.items.find((i) => i.param === lower)?.handle ??
          facet.items.find((i) => i.handle === v)?.handle ??
          v
        )
      })
    const prev = out[facet.handle]
    out[facet.handle] = [prev, ...values].flat().filter(Boolean).join(",") || undefined
  }
  return out
}

/**
 * A listing link's query for `choices` (item handles) of the filter `facetHandle`,
 * in the shop's language: ("sexe", ["fille"]) → { gender: "girls" } in English.
 * Falls back to the handles when the filter isn't in `facets`.
 */
export const filterQuery = (
  facets: StoreFacet[] | null | undefined,
  facetHandle: string,
  choices: string[]
): Record<string, string> => {
  const facet = withParams(facets ?? []).find((f) => f.handle === facetHandle)
  if (!facet) return { [facetHandle]: choices.join(",") }
  const names = choices.map((h) => facet.items.find((i) => i.handle === h)?.param ?? h)
  return { [facet.param ?? facetHandle]: names.join(",") }
}
