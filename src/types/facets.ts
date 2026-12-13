/** GET /store/facets (backend facet module). */
export type StoreFacetItem = {
  id: string
  handle: string
  type: "group" | "single"
  label: string
  /** Set when the merchant chose a custom colour or gradient. */
  swatch: { type: "color" | "gradient"; css: string } | null
  swatch_mode: "borrow" | "auto_gradient" | "custom" | "preset"
  /** Untranslated source values in the item, to draw a colour swatch from. */
  values: string[]
  /** Products matching every other filter's selection. */
  count: number
  selected: boolean
}

export type StoreFacet = {
  id: string
  handle: string
  title: string
  ui_type: "checkbox" | "swatch" | "pills" | "range"
  items: StoreFacetItem[]
}

export type StoreFacetsResponse = {
  facets: StoreFacet[]
  product_ids: string[]
  count: number
  offset: number
  limit: number
}
