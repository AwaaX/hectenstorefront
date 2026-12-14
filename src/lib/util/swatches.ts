import { HttpTypes } from "@medusajs/types"

const isBuyable = (v: HttpTypes.StoreProductVariant) =>
  !v.manage_inventory || !!v.allow_backorder || (v.inventory_quantity ?? 0) > 0

/**
 * Values of `option` that no in-stock variant has, given the values chosen so
 * far for the other options (option id → value). They stay visible on the
 * product page but crossed out, as on hecten.com.
 */
export const unavailableValues = (
  product: HttpTypes.StoreProduct,
  option: HttpTypes.StoreProductOption,
  chosen: Record<string, string | undefined>
): Set<string> => {
  const others = Object.entries(chosen).filter(([id, value]) => id !== option.id && !!value)
  const off = new Set<string>()
  for (const value of new Set(option.values?.map((v) => v.value) ?? [])) {
    const buyable = (product.variants ?? []).some((variant) => {
      const own = (id: string) => variant.options?.find((o) => o.option_id === id)?.value
      return (
        own(option.id) === value &&
        others.every(([id, wanted]) => own(id) === wanted) &&
        isBuyable(variant)
      )
    })
    if (!buyable) off.add(value)
  }
  return off
}
