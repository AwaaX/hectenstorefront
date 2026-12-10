"use client"

import { useState } from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import { HttpTypes } from "@medusajs/types"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import { useWishlist } from "@lib/context/wishlist-context"
import { getProductPrice } from "@lib/util/get-product-price"
import { getDefaultProductVariant } from "@lib/util/product"
import { getColorSwatch, getOptionValueLabels } from "@lib/util/product-options"
import type { ProductRating } from "@lib/data/products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"

const COLOR_OPTION_TITLES = ["color", "colour", "couleur"]

type Swatch = { label: string; image?: string; color: string | null }

/**
 * One swatch per value of the product's colour option, using the image of a
 * variant in that colour (its thumbnail, else its first image). A product
 * with a single colour falls back to its main image; otherwise colours
 * without an image show as a plain colour square.
 */
const getSwatches = (product: HttpTypes.StoreProduct): Swatch[] => {
  const option = product.options?.find((o) =>
    COLOR_OPTION_TITLES.includes(o.title?.trim().toLowerCase() ?? "")
  )
  const values = option?.values ?? []
  const labels = option ? getOptionValueLabels(option) : new Map<string, string>()
  return values
    .map((value) => {
      const images = (product.variants ?? [])
        .filter((v) => v.options?.some((o) => o.value === value.value))
        .map((v) => v.thumbnail || v.images?.[0]?.url)
      return {
        label: labels.get(value.value) ?? value.value,
        image:
          images.find(Boolean) ||
          (values.length === 1 ? product.thumbnail ?? undefined : undefined),
        color: getColorSwatch(value.value),
      }
    })
    .filter((s) => s.image || s.color)
}

const WishlistToggle = ({
  product,
  variantId: variantIdOverride,
}: {
  product: HttpTypes.StoreProduct
  variantId?: string
}) => {
  const t = useTranslations("Wishlist.Toggle")
  const { isInWishlist, isPending, toggleWishlist } = useWishlist()
  const variantId = variantIdOverride ?? getDefaultProductVariant(product)?.id
  const saved = isInWishlist(variantId)
  const label = saved ? t("remove") : t("add")

  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={saved}
      title={label}
      disabled={!variantId || isPending(variantId)}
      onClick={() => variantId && toggleWishlist(variantId, product.id)}
      className="absolute top-3 right-3 z-10 flex items-center justify-center w-[34px] h-[34px] rounded-full bg-white text-[#ff6f3c] hover:bg-[#ff6f3c] hover:text-white disabled:opacity-60 duration-300"
    >
      <Icon.HeartIcon size={18} weight={saved ? "fill" : "regular"} />
    </button>
  )
}

const Stars = ({ rating }: { rating: ProductRating }) => {
  const t = useTranslations("Product.Card")
  const rounded = Math.round(rating.average)
  const label = `${t("rating", { rating: rating.average.toFixed(1) })}, ${t("reviews", { count: rating.count })}`
  return (
    <span
      role="img"
      aria-label={label}
      className="flex shrink-0 items-center text-[12px] leading-[18px] text-[#494949]"
    >
      {/* Phones: one star, the average and the count, e.g. "★ 4.8 (12)" */}
      <span aria-hidden className="flex items-center gap-x-[3px] sm:hidden">
        <Icon.StarIcon size={13} weight="fill" className="text-[#ff9a3c]" />
        <span className="font-medium text-[#222]">{rating.average.toFixed(1)}</span>
        <span>({rating.count})</span>
      </span>
      {/* Wider screens: five stars and "(12 reviews)" */}
      <span aria-hidden className="max-sm:hidden flex items-center gap-x-[6px]">
        <span className="flex gap-x-[2px] text-[#ff9a3c]">
          {Array.from({ length: 5 }, (_, i) => (
            <Icon.StarIcon
              key={i}
              size={13}
              weight={i < rounded ? "fill" : "regular"}
            />
          ))}
        </span>
        <span>({t("reviews", { count: rating.count })})</span>
      </span>
    </span>
  )
}

/**
 * Hecten product card: product on a light grey tile (products are shot on
 * transparent backgrounds), one-line title, price (rating wrapping below
 * it when space is short), and a sideways-scrolling row of square colour
 * thumbnails. Hovering a colour previews it; clicking selects it.
 * Rows have fixed heights so cards (and loading skeletons) line up.
 */
export default function ProductCard({
  product,
  rating,
  wishlistVariantId,
}: {
  product: HttpTypes.StoreProduct
  /** Shown beside the price when the product has at least one review */
  rating?: ProductRating
  /** Variant the wishlist heart acts on; defaults to the default variant */
  wishlistVariantId?: string
}) {
  const t = useTranslations("Product.Card")
  const locale = useLocale()
  const { cheapestPrice } = getProductPrice({ product, locale })
  const swatches = getSwatches(product)
  const [selected, setSelected] = useState<Swatch | null>(null)
  const [hovered, setHovered] = useState<Swatch | null>(null)
  const image = (hovered ?? selected)?.image || product.thumbnail
  const href = {
    pathname: "/products/[handle]" as const,
    params: { handle: product.handle! },
  }

  return (
    <article className="relative font-[system-ui] text-[#222]">
      <LocalizedClientLink
        href={href}
        tabIndex={-1}
        aria-hidden
        className="relative block aspect-[3/4] bg-[#f0f0f0]"
      >
        {image && (
          <Image
            src={image}
            alt={product.title ?? ""}
            fill
            sizes="(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"
            className="object-contain p-[6%]"
          />
        )}
      </LocalizedClientLink>
      <WishlistToggle product={product} variantId={wishlistVariantId} />

      {/* The link wraps the heading, so the title text is the <h3> itself */}
      <LocalizedClientLink href={href} className="mt-4 block hover:underline">
        <h3 className="truncate text-[16px] leading-[24px] font-medium">
          {product.title}
        </h3>
      </LocalizedClientLink>
      {/* Price and rating on one line (the rating is compact on phones) */}
      <div className="flex h-[24px] items-center justify-between gap-x-2">
        {cheapestPrice && (
          <p className="min-w-0 truncate text-[15px] leading-[24px]">
            {cheapestPrice.price_type === "sale" && (
              <s className="mr-2 text-[#999]">{cheapestPrice.original_price}</s>
            )}
            {cheapestPrice.calculated_price}
          </p>
        )}
        {rating && <Stars rating={rating} />}
      </div>

      {/* Square colour thumbnails, scrolling sideways. Sized from the card
          width so 3.5 / 4.5 / 5.5 fit (phones / tablets / desktop): the cut
          one shows there are more to scroll */}
      <div className="mt-[14px] overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {swatches.length > 0 && (
          <ul
            aria-label={t("colors")}
            className="flex gap-[8px]"
            onMouseLeave={() => setHovered(null)}
          >
            {swatches.map((s) => {
              const active = selected?.label === s.label
              return (
                <li
                  key={s.label}
                  className="shrink-0 snap-start w-[calc((100%-24px)/3.5)] sm:w-[calc((100%-32px)/4.5)] lg:w-[calc((100%-40px)/5.5)]"
                >
                  <button
                    type="button"
                    title={s.label}
                    aria-label={s.label}
                    aria-pressed={active}
                    onMouseEnter={() => setHovered(s)}
                    onFocus={() => setHovered(s)}
                    onBlur={() => setHovered(null)}
                    onClick={() => setSelected(active ? null : s)}
                    className={`relative block w-full aspect-square overflow-hidden bg-[#f0f0f0] border ${
                      active ? "border-black" : "border-[#ccc] hover:border-[#888]"
                    } duration-200`}
                    style={s.image ? undefined : { backgroundColor: s.color! }}
                  >
                    {s.image && (
                      <Image
                        src={s.image}
                        alt=""
                        fill
                        sizes="60px"
                        className="object-contain p-[3px]"
                      />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </article>
  )
}
