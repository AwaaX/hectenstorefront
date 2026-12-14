"use server"

import { sdk } from "@lib/config"
import type { StoreSwatchProduct } from "types/swatches"

/**
 * Render-ready swatches of many products in one call (backend swatch
 * module, GET /store/swatches).
 *   - context "page": every option with its display settings (product page)
 *   - context "card": only the card option, limited, with `more`
 *
 * Returns [] when the route can't be reached (e.g. a backend without the
 * swatch module), so callers keep their own fallback swatches.
 */
export const getSwatches = async (
  productIds: string[],
  context: "card" | "page" = "page"
): Promise<StoreSwatchProduct[]> => {
  const ids = Array.from(new Set(productIds.filter(Boolean))).slice(0, 100)
  if (!ids.length) return []
  try {
    const { products } = await sdk.client.fetch<{ products: StoreSwatchProduct[] }>("/store/swatches", {
      method: "GET",
      query: { product_id: ids, context },
      next: { revalidate: 60 },
    })
    return products ?? []
  } catch (error) {
    console.error("Failed to fetch swatches:", error)
    return []
  }
}
