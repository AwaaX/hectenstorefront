import { getLocale } from "@lib/data/locale-actions"
import { getProductRatings, listProducts } from "@lib/data/products"
import { getRegion } from "@lib/data/regions"
import { HttpTypes } from "@medusajs/types"
import { getTranslations } from "next-intl/server"
import ProductCarousel from "@modules/home/components/product-carousel"

type RelatedProductsProps = {
  product: HttpTypes.StoreProduct
  countryCode: string
}

const MAX_RELATED = 8

/**
 * "Similar products" under the product page, as on hecten.com: a left-aligned
 * heading over the site's product cards (4 per view on desktop, 2 on phones),
 * from the product's categories (else its collection).
 */
export default async function RelatedProducts({
  product,
  countryCode,
}: RelatedProductsProps) {
  const region = await getRegion(countryCode)
  if (!region) {
    return null
  }

  const locale = await getLocale()
  const queryParams: HttpTypes.StoreProductListParams = {
    region_id: region.id,
    is_giftcard: false,
    limit: MAX_RELATED + 1,
    // Same fields as the homepage carousels (prices, swatches, translations)
    fields: `*variants.calculated_price,*variants.options,*variants.images,*options.values,${
      locale ? `*custom_translation.${locale}` : "*custom_translation"
    }`,
  } as HttpTypes.StoreProductListParams
  if (product.categories && product.categories.length > 0) {
    queryParams.category_id = product.categories
      .map((c) => c.id)
      .filter(Boolean) as string[]
  } else if (product.collection_id) {
    queryParams.collection_id = [product.collection_id]
  }

  const products = await listProducts({ queryParams, countryCode }).then(
    ({ response }) =>
      response.products
        .filter((p) => p.id !== product.id)
        .slice(0, MAX_RELATED)
  )

  if (!products.length) {
    return null
  }

  const [t, ratings] = await Promise.all([
    getTranslations("Product.Related"),
    getProductRatings(products.map((p) => p.id)),
  ])

  return (
    <section className="font-[system-ui]">
      <h2 className="mb-6 text-[24px] leading-[36px] font-semibold text-black">
        {t("heading")}
      </h2>
      <ProductCarousel products={products} ratings={ratings} />
    </section>
  )
}
