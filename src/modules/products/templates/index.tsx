import React, { Suspense } from "react"

import { buildProductAnalyticsItem, getAnalyticsValue } from "@lib/analytics"
import AnalyticsEvent from "@modules/analytics/components/event"
import ProductActions from "@modules/products/components/product-actions"
import RelatedProducts from "@modules/products/components/related-products"
import ProductCarouselSkeleton from "@modules/home/components/product-carousel/skeleton"
import { notFound } from "next/navigation"
import { HttpTypes } from "@medusajs/types"
import ProductReviews from "../components/product-reviews"
import ProductInfoTabs from "../components/product-info-tabs"
import { ProductDetailsPanel } from "@modules/common/components/swh/panels"
import { SelectedOptionsProvider } from "@modules/products/context/selected-options"
import { getSiteBrandInformation } from "@lib/data/information"
import { getProductAttributes, getProductReviews } from "@lib/data/products"
import { getSwatches } from "@lib/data/swatches"
import descriptionCss from "@lib/data/hecten-description-css.json"

type ProductTemplateProps = {
  product: HttpTypes.StoreProduct
  region: HttpTypes.StoreRegion
  countryCode: string
  selectedVariantId?: string
}

const ProductTemplate = async ({
  product,
  region,
  countryCode,
  selectedVariantId,
}: ProductTemplateProps) => {
  if (!product || !product.id) {
    return notFound()
  }

  const [brandInfo, attributes, reviewSummary, swatches] = await Promise.all([
    getSiteBrandInformation(),
    getProductAttributes(product.id),
    getProductReviews({ productId: product.id, limit: 1 }).catch(() => null),
    getSwatches([product.id], "page"),
  ])
  // The wordmark shown in the "Guarantees" block (same logo as the header).
  const brandLogo = brandInfo?.logo ?? null

  const productAnalyticsItem = buildProductAnalyticsItem({
    product,
    variantId: selectedVariantId,
  })

  return (
    <>
      <AnalyticsEvent
        eventName="view_item"
        ecommerce={{
          currency: region.currency_code?.toUpperCase(),
          value: getAnalyticsValue([productAnalyticsItem]),
          items: [productAnalyticsItem],
        }}
      />

      {/* Shares the chosen options (and quantity) with the gallery and the
          sticky tabs' "Add to cart" */}
      <SelectedOptionsProvider swatches={swatches[0]?.options ?? []}>
        <div className="product-detail grouped container">
          <div className="featured-product underwear py-4">
            {/* Section 1 - Two Columns - Col1:Media - Col2:Information */}
            {/* As on hecten.com: gallery 40%, details 56%, 4% gutter. Not a
                nested .container (that would shrink the section a second time). */}
            <div className="flex justify-between gap-y-6 flex-wrap">
              <ProductDetailsPanel data={product} region={region} />
              <div className="product-infor w-full md:w-[56%] font-[system-ui]">
                <ProductActions
                  product={product}
                  region={region}
                  selectedVariantId={selectedVariantId}
                  brandLogo={brandLogo}
                  rating={
                    reviewSummary?.count
                      ? { average: reviewSummary.average_rating, count: reviewSummary.count }
                      : null
                  }
                />
              </div>
            </div>
          </div>
        </div>

        {/* Section 2 - Description, additional information (attributes) and
            reviews under a sticky tab bar, as on hecten.com. Full width so the
            bar's white background spans the page. */}
        <ProductInfoTabs
          product={product}
          descriptionCss={
            (descriptionCss as Record<string, string>)[
              String((product.metadata as Record<string, unknown> | null)?.sku ?? "")
            ]
          }
          attributes={attributes}
          reviewCount={reviewSummary?.count ?? 0}
          rating={
            reviewSummary?.count
              ? { average: reviewSummary.average_rating, count: reviewSummary.count }
              : null
          }
          reviews={<ProductReviews key="reviews" productId={product.id} inline />}
        />
      </SelectedOptionsProvider>

      {/* Section 3 - Related Products */}
      <div className="product-detail grouped container">
        <div
          className="content-container my-16 small:my-32"
          data-testid="related-products-container"
        >
          <Suspense
            fallback={
              <div>
                <div className="mb-6 h-[36px] w-[220px] animate-pulse rounded bg-[#f0f0f0]" />
                <ProductCarouselSkeleton />
              </div>
            }
          >
            <RelatedProducts product={product} countryCode={countryCode} />
          </Suspense>
        </div>
      </div>
    </>
  )
}

export default ProductTemplate
