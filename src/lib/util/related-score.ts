import { HttpTypes } from "@medusajs/types"

/**
 * Ranking for the product page's "Similar products".
 *
 * score = 0.65 x category similarity + 0.20 x popularity + 0.15 x price
 *         proximity (+ up to 0.05 for good reviews, added by the caller)
 *
 * - Category similarity: the categories a candidate shares with the product,
 *   each weighted by how telling it is. A category most of the candidates
 *   are in ("Trousses de maquillage") says little; a rare one ("Vanity case
 *   rigide") says a lot (inverse frequency within the candidate pool).
 *   Subcategories count 1.5x top-level ones. Normalised to 0-1 against the
 *   best candidate.
 * - Popularity: position in the best sellers (orders over the last 7 days,
 *   then 30, 90 days and all time), 1 for the top seller down to ~0.
 * - Price proximity: cheaper / dearer of the two "from" prices, so a 20 EUR
 *   pouch isn't pushed next to a 90 EUR case.
 * Out-of-stock candidates are dropped before scoring.
 */
export const RELATED_WEIGHTS = {
  category: 0.65,
  popularity: 0.2,
  price: 0.15,
  rating: 0.05,
} as const

const SUBCATEGORY_BOOST = 1.5

type Category = { id: string; parent_category_id?: string | null }

const categoriesOf = (p: HttpTypes.StoreProduct): Category[] =>
  ((p.categories ?? []) as Category[]).filter((c) => !!c?.id)

/** The lowest calculated price over the product's variants. */
export const fromPrice = (p: HttpTypes.StoreProduct): number | null => {
  const amounts = (p.variants ?? [])
    .map((v) => v.calculated_price?.calculated_amount)
    .filter((a): a is number => typeof a === "number" && a > 0)
  return amounts.length ? Math.min(...amounts) : null
}

export type ScoredProduct = {
  product: HttpTypes.StoreProduct
  score: number
  parts: { category: number; popularity: number; price: number }
}

export const scoreRelatedProducts = ({
  product,
  candidates,
  bestSellerRank,
}: {
  product: HttpTypes.StoreProduct
  /** In stock, without the product itself */
  candidates: HttpTypes.StoreProduct[]
  /** product id -> 0-based position in the best sellers */
  bestSellerRank: Map<string, number>
}): ScoredProduct[] => {
  const own = new Map(categoriesOf(product).map((c) => [c.id, c]))
  if (!candidates.length) return []

  // How many candidates are in each of the product's categories
  const frequency = new Map<string, number>()
  for (const candidate of candidates) {
    for (const c of categoriesOf(candidate)) {
      if (own.has(c.id)) frequency.set(c.id, (frequency.get(c.id) ?? 0) + 1)
    }
  }

  const n = candidates.length
  const weightOf = (id: string) => {
    const idf = Math.log(1 + n / (frequency.get(id) ?? n))
    return own.get(id)?.parent_category_id ? idf * SUBCATEGORY_BOOST : idf
  }

  const rawCategory = candidates.map((candidate) =>
    categoriesOf(candidate).reduce(
      (sum, c) => (own.has(c.id) ? sum + weightOf(c.id) : sum),
      0
    )
  )
  const maxCategory = Math.max(...rawCategory, 0)

  const ownPrice = fromPrice(product)
  const rankCount = Math.max(bestSellerRank.size, 1)

  return candidates
    .map((candidate, i) => {
      const category = maxCategory > 0 ? rawCategory[i] / maxCategory : 0
      const rank = bestSellerRank.get(candidate.id)
      const popularity = rank === undefined ? 0 : 1 - rank / rankCount
      const price = fromPrice(candidate)
      const priceProximity =
        ownPrice && price ? Math.min(ownPrice, price) / Math.max(ownPrice, price) : 0

      return {
        product: candidate,
        score:
          RELATED_WEIGHTS.category * category +
          RELATED_WEIGHTS.popularity * popularity +
          RELATED_WEIGHTS.price * priceProximity,
        parts: { category, popularity, price: priceProximity },
      }
    })
    .sort((a, b) => b.score - a.score)
}

/** Bonus for well-reviewed products: full at 5 stars with 10+ reviews. */
export const ratingBonus = (rating?: { average: number; count: number }) =>
  rating
    ? RELATED_WEIGHTS.rating *
      (rating.average / 5) *
      Math.min(rating.count, 10) / 10
    : 0
