/** GET /store/facets (backend facet module). */
export type StoreFacetItem = {
  id: string
  handle: string
  type: "group" | "single"
  label: string
  /**
   * The item's swatch as CSS background: its own (custom / preset), its
   * value's default swatch (borrow) or its members' gradient (auto).
   */
  swatch: { type: "color" | "multi_color" | "gradient" | "image"; css: string; image_url?: string | null } | null
  swatch_mode: "borrow" | "auto_gradient" | "custom" | "preset"
  /** Untranslated source values in the item, to draw a colour swatch from. */
  values: string[]
  /** Products matching every other filter's selection. */
  count: number
  selected: boolean
  /** Storefront only: the choice's name in the URL, in the shop's language ("white"). */
  param?: string
}

export type StoreFacet = {
  id: string
  handle: string
  title: string
  ui_type: "checkbox" | "swatch" | "pills" | "range"
  items: StoreFacetItem[]
  /** Storefront only: the filter's name in the URL, in the shop's language ("colour"). */
  param?: string
}

export type StoreFacetsResponse = {
  facets: StoreFacet[]
  product_ids: string[]
  count: number
  offset: number
  limit: number
}
