"use client"
import React from "react"
import { HttpTypes } from "@medusajs/types"
import type { ProductGridCardData } from "../product-previews/types"
import { SwhGallery } from "../gallery"
import { useSelectedOptions } from "@modules/products/context/selected-options"

/** Props for ProductDetailsPanel component */
interface ProductDetailsPanelProps {
  /** Product data to display */
  data: ProductGridCardData
  /** Store region for pricing context */
  region: HttpTypes.StoreRegion
}

/**
 * Product details image carousel panel
 * Displays product images in an interactive custom gallery with thumbnail navigation
 */
const ProductDetailsPanel = ({ data: productMain, region }: ProductDetailsPanelProps) => {
  const selectedOptions = useSelectedOptions()?.options ?? {}

  // First variant matching every option picked so far (e.g. just the colour)
  // that has its own images; null until something is picked
  const chosen = Object.entries(selectedOptions).filter(([, value]) => value)
  const matchingVariant = chosen.length
    ? productMain.variants?.find(
        (v) =>
          (v.thumbnail || v.images?.length) &&
          chosen.every(([optionId, value]) =>
            v.options?.some(
              (o) => o.option_id === optionId && o.value === value
            )
          )
      )
    : undefined

  // The variant's thumbnail and images, else the product's (thumbnail is
  // nullable on both, so empty entries are dropped)
  const urls = matchingVariant
    ? [
        matchingVariant.thumbnail,
        ...(matchingVariant.images ?? []).map((img) => img.url),
      ]
    : [
        productMain.thumbnail,
        ...(productMain.images || []).map((img: any) => img.url),
      ]
  const galleryImages = Array.from(
    new Set(urls.filter((url): url is string => !!url))
  ).map((url) => ({ url, alt: productMain.title }))

  return (
    <div className="w-full md:w-[40%]">
      {/* Remount on a new image set so the gallery starts at the first image */}
      <SwhGallery
        key={galleryImages.map((i) => i.url).join("|")}
        images={galleryImages}
        productTitle={productMain.title}
        thumbnailPosition="bottom"
      />
    </div>
  )
}

export default ProductDetailsPanel
