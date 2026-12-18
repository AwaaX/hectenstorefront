import type { HttpTypes } from "@medusajs/types"
import { getOptionLabel, getOptionValueLabels } from "./product-options"

/**
 * Readable variant links for the product page: one query parameter per option,
 * in the shop's language, e.g. `?couleur=noir&modele=classique` (fr) or
 * `?color=black` (en), instead of `?v_id=variant_01…`.
 *
 * Key: the option's label, slugified. Value: the value's label, slugified.
 * Labels come from the backend's localized option texts, so a link built on a
 * product card and read on the product page (same locale) always agree.
 * Reading also accepts the untranslated value (`noir` on the English site).
 */

type Product = Pick<HttpTypes.StoreProduct, "options" | "variants">
type Option = NonNullable<HttpTypes.StoreProduct["options"]>[number]
type Variant = NonNullable<HttpTypes.StoreProduct["variants"]>[number]

/** "Noir ébène" → "noir-ebene" */
export const slugify = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")

/** Query parameters the listing and product pages use for something else. */
const RESERVED = new Set(["v_id", "page", "sortby", "q", "query"])

/** Options shoppers choose from (more than one value), with their parameter key. */
const choosableOptions = (product: Product) =>
  (product.options ?? [])
    .filter((o) => (o.values?.length ?? 0) > 1)
    .map((o) => {
      const key = slugify(getOptionLabel(o)) || slugify(o.title ?? "")
      return { option: o, key: key && !RESERVED.has(key) ? key : o.id }
    })

const valueSlug = (option: Option, raw: string) =>
  slugify(getOptionValueLabels(option).get(raw) ?? raw)

/**
 * The query for a link to `variantId`. With `optionIds`, only those options are
 * named (a colour swatch: `?couleur=noir`); the page picks the first value of the
 * others. Undefined when the variant isn't found or nothing needs choosing.
 */
export const variantQuery = (
  product: Product,
  variantId: string | undefined,
  optionIds?: string[]
): Record<string, string> | undefined => {
  const variant = variantId ? product.variants?.find((v) => v.id === variantId) : undefined
  if (!variant) return undefined
  const query: Record<string, string> = {}
  for (const { option, key } of choosableOptions(product)) {
    if (optionIds && !optionIds.includes(option.id)) continue
    const raw = variant.options?.find((vo) => vo.option_id === option.id)?.value
    if (raw) query[key] = valueSlug(option, raw)
  }
  return Object.keys(query).length ? query : undefined
}

/**
 * The variant named by the page's query (see `variantQuery`). Options left out
 * take their first value that still has a variant. Undefined when no parameter
 * names one of the product's values.
 */
export const variantFromQuery = (
  product: Product,
  query: Record<string, string | string[] | undefined>
): Variant | undefined => {
  const params = new Map(
    Object.entries(query).map(([k, v]) => [k.toLowerCase(), Array.isArray(v) ? v[0] : v])
  )
  const chosen = new Map<string, string>()
  for (const { option, key } of choosableOptions(product)) {
    const wanted = params.get(key)
    if (!wanted) continue
    const slug = slugify(wanted)
    const value = option.values?.find(
      (v) => v.value && (valueSlug(option, v.value) === slug || slugify(v.value) === slug)
    )?.value
    if (value) chosen.set(option.id, value)
  }
  if (!chosen.size) return undefined

  const variants = (product.variants ?? []).filter((v) =>
    [...chosen].every(([id, value]) =>
      v.options?.some((vo) => vo.option_id === id && vo.value === value)
    )
  )
  // The other options' first values win
  const rank = (v: Variant) =>
    (product.options ?? []).reduce((sum, o) => {
      if (chosen.has(o.id)) return sum
      const value = v.options?.find((vo) => vo.option_id === o.id)?.value
      const i = o.values?.findIndex((x) => x.value === value) ?? -1
      return sum + (i < 0 ? 999 : i)
    }, 0)
  return variants.sort((a, b) => rank(a) - rank(b))[0]
}
