import { getRelatedProducts } from "@lib/data/related-products"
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
 * heading over the site's product cards (4 per view on desktop, 2 on phones).
 * Which products, and in what order, is decided by getRelatedProducts
 * (shared categories weighted by how specific they are, sales, price, reviews;
 * in stock only).
 */
export default async function RelatedProducts({
  product,
  countryCode,
}: RelatedProductsProps) {
  const [{ products, ratings }, t] = await Promise.all([
    getRelatedProducts({ product, countryCode, limit: MAX_RELATED }),
    getTranslations("Product.Related"),
  ])

  if (!products.length) {
    return null
  }

  return (
    <section className="font-[system-ui]">
      <h2 className="mb-6 text-[24px] leading-[36px] font-semibold text-black">
        {t("heading")}
      </h2>
      <ProductCarousel products={products} ratings={ratings} />
    </section>
  )
}
