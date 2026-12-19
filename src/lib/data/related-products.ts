import "server-only"

import { sdk } from "@lib/config"
import { HttpTypes } from "@medusajs/types"
import { isProductInStock } from "@lib/util/product"
import {
  ratingBonus,
  scoreRelatedProducts,
} from "@lib/util/related-score"
import { getAuthHeaders } from "./cookies"
import { getLocale } from "./locale-actions"
import { getProductRatings, listProducts } from "./products"
import { getRegion } from "./regions"
import type { ProductRating } from "./products"

/** How many candidates to score (all products sharing a category, up to this) */
const POOL_SIZE = 100
/** Best sellers the backend returns at most */
const BEST_SELLERS = 24
/** Candidates whose reviews are fetched (one request each) for the rating bonus */
const SHORTLIST = 16

/** Just what scoring needs: categories, prices and stock */
const SCORING_FIELDS = [
  "id",
  "categories.id",
  "categories.parent_category_id",
  "*variants.calculated_price",
  "+variants.inventory_quantity",
  "+variants.manage_inventory",
  "+variants.allow_backorder",
].join(",")

/**
 * The scoring pool: ids, categories, prices and stock only. Asked for without
 * a locale on purpose: a translated response embeds every category's full
 * description (and the products' own texts) whatever `fields` says, about
 * 3.5 MB for 100 products, too big for Next's fetch cache (2 MB), so every
 * product page downloaded it again. Untranslated it is ~0.4 MB and cached.
 */
const getScoringPool = async (
  regionId: string,
  filter: Partial<HttpTypes.StoreProductListParams>
): Promise<HttpTypes.StoreProduct[]> =>
  sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[] }>("/store/products", {
      method: "GET",
      query: {
        ...filter,
        region_id: regionId,
        is_giftcard: false,
        limit: POOL_SIZE,
        fields: SCORING_FIELDS,
      },
      // Empty, not absent: the sdk wrapper only fills in a missing locale
      headers: { "x-medusa-locale": "" },
      next: { revalidate: 3600 },
    })
    .then(({ products }) => products ?? [])
    .catch(() => [])

/** Products ordered by sales (see listBestSellingProducts), with stock */
const getBestSellers = async (
  regionId: string
): Promise<HttpTypes.StoreProduct[]> =>
  sdk.client
    .fetch<{ products: HttpTypes.StoreProduct[] }>(
      "/store/products/best-sellers",
      {
        method: "GET",
        query: {
          limit: BEST_SELLERS,
          region_id: regionId,
          fields:
            "id,+variants.inventory_quantity,+variants.manage_inventory,+variants.allow_backorder",
        },
        headers: { ...(await getAuthHeaders()) },
        next: { revalidate: 3600 },
      }
    )
    .then(({ products }) => products ?? [])
    .catch(() => [])

/**
 * The product page's "Similar products": candidates sharing a category with
 * the product (else its collection), out-of-stock ones dropped, ranked by
 * scoreRelatedProducts + a small review bonus. Free slots are filled with
 * best sellers. Returns full card data, in rank order, with the ratings.
 */
export const getRelatedProducts = async ({
  product,
  countryCode,
  limit = 8,
}: {
  product: HttpTypes.StoreProduct
  countryCode: string
  limit?: number
}): Promise<{
  products: HttpTypes.StoreProduct[]
  ratings: Record<string, ProductRating>
}> => {
  const region = await getRegion(countryCode)
  if (!region) return { products: [], ratings: {} }

  const categoryIds = (product.categories ?? [])
    .map((c) => c.id)
    .filter(Boolean) as string[]

  const poolFilter: Partial<HttpTypes.StoreProductListParams> = categoryIds.length
    ? { category_id: categoryIds }
    : product.collection_id
    ? { collection_id: [product.collection_id] }
    : {}

  const [pool, bestSellers] = await Promise.all([
    Object.keys(poolFilter).length
      ? getScoringPool(region.id, poolFilter)
      : Promise.resolve([]),
    getBestSellers(region.id),
  ])

  const bestSellerRank = new Map(bestSellers.map((p, i) => [p.id, i]))
  const candidates = pool.filter(
    (p) => p.id !== product.id && isProductInStock(p)
  )

  // Rank, then refine the shortlist with reviews
  const shortlist = scoreRelatedProducts({
    product,
    candidates,
    bestSellerRank,
  }).slice(0, SHORTLIST)

  const shortlistRatings = await getProductRatings(
    shortlist.map((s) => s.product.id)
  )

  const ranked = shortlist
    .map((s) => ({
      id: s.product.id,
      score: s.score + ratingBonus(shortlistRatings[s.product.id]),
    }))
    .sort((a, b) => b.score - a.score)
    .map((s) => s.id)
    .slice(0, limit)

  // Not enough similar products: fill with in-stock best sellers
  for (const p of bestSellers) {
    if (ranked.length >= limit) break
    if (p.id !== product.id && !ranked.includes(p.id) && isProductInStock(p)) {
      ranked.push(p.id)
    }
  }

  if (!ranked.length) return { products: [], ratings: {} }

  // Full card data for the winners only, kept in rank order
  const locale = await getLocale()
  const cards = await listProducts({
    countryCode,
    queryParams: {
      id: ranked,
      limit: ranked.length,
      // Same fields as the homepage carousels (prices, swatches, translations)
      fields: `*variants.calculated_price,*variants.options,*variants.images,*options.values,${
        locale ? `*custom_translation.${locale}` : "*custom_translation"
      }`,
    } as HttpTypes.StoreProductListParams,
  })
    .then(({ response }) => response.products)
    .catch(() => [])

  const byId = new Map(cards.map((p) => [p.id, p]))
  const products = ranked
    .map((id) => byId.get(id))
    .filter((p): p is HttpTypes.StoreProduct => !!p)

  // Ratings of the fillers (best sellers) weren't fetched yet
  const fetched = new Set(shortlist.map((s) => s.product.id))
  const missing = products.map((p) => p.id).filter((id) => !fetched.has(id))
  const ratings = {
    ...shortlistRatings,
    ...(missing.length ? await getProductRatings(missing) : {}),
  }

  return { products, ratings }
}
