"use client"

import { useMemo, useState } from "react"
import Image from "next/image"
import { useLocale, useTranslations } from "next-intl"
import { HttpTypes } from "@medusajs/types"
import * as Icon from "@phosphor-icons/react/dist/ssr"
import { useWishlist } from "@lib/context/wishlist-context"
import { getProductPrice } from "@lib/util/get-product-price"
import { getDefaultProductVariant } from "@lib/util/product"
import { getColorSwatch, getOptionValueLabels } from "@lib/util/product-options"
import { variantQuery } from "@lib/util/variant-params"
import type { ProductRating } from "@lib/data/products"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { useCardSwatches } from "@lib/hooks/use-card-swatches"
import { isVisualSwatch, SwatchFill } from "@modules/products/components/swatch"
import type { StoreSwatchOption, StoreSwatchVisual } from "types/swatches"

const COLOR_OPTION_TITLES = ["color", "colour", "couleur"]

type Swatch = {
  label: string
  /** Large photo shown in the card when the swatch is hovered or picked. */
  image?: string
  color: string | null
  /** The backend's swatch (colour, gradient, small image), when there is one. */
  tile?: StoreSwatchVisual
  /** First variant with this value: the product link preselects it. */
  variantId?: string
  /** Every variant with this value. */
  variantIds?: string[]
  /** The option the swatch belongs to: its link names only that option (?couleur=noir). */
  optionId?: string
}

const norm = (s: string) => s.trim().toLowerCase()

type Variant = NonNullable<HttpTypes.StoreProduct["variants"]>[number]

/**
 * On a filtered listing, the variant that matches the filter (e.g. Couleur: Noir)
 * and its own photo. Among matching variants, the first values of the product's
 * other options win (e.g. the first Modèle), preferring one with its own photo.
 */
const pickFilteredVariant = (
  product: HttpTypes.StoreProduct,
  wanted: string[]
): { variant: Variant; photo?: string; optionIds: string[] } | null => {
  if (!wanted.length) return null
  const want = new Set(wanted.map(norm))
  const options = product.options ?? []
  const filtered = options.filter((o) => o.values?.some((v) => want.has(norm(v.value))))
  if (!filtered.length) return null
  const variants = product.variants ?? []
  const candidates = variants.filter((v) =>
    filtered.every((o) =>
      v.options?.some((vo) => vo.option_id === o.id && want.has(norm(vo.value ?? "")))
    )
  )
  if (!candidates.length) return null

  // Images every variant lists are the product's general images, not a variant's own
  const shared = new Set<string>()
  if (variants.length > 1) {
    const [first, ...rest] = variants
    for (const img of first.images ?? [])
      if (rest.every((v) => v.images?.some((i) => i.url === img.url))) shared.add(img.url)
  }
  const photoOf = (v: Variant) =>
    v.thumbnail || v.images?.find((i) => !shared.has(i.url))?.url || undefined

  const others = options.filter((o) => !filtered.includes(o))
  const rank = (v: Variant) =>
    others.reduce((sum, o) => {
      const value = v.options?.find((vo) => vo.option_id === o.id)?.value
      const i = o.values?.findIndex((x) => x.value === value) ?? -1
      return sum + (i < 0 ? 999 : i)
    }, 0)
  const sorted = [...candidates].sort((a, b) => rank(a) - rank(b))
  const variant = sorted.find((v) => photoOf(v)) ?? sorted[0]
  return { variant, photo: photoOf(variant), optionIds: filtered.map((o) => o.id) }
}

/** The backend's card swatches (GET /store/swatches?context=card). */
const fromBackend = (option: StoreSwatchOption): Swatch[] =>
  option.values
    .filter((v) => isVisualSwatch(v.swatch))
    .map((v) => ({
      label: v.title,
      image: v.preview_image ?? undefined,
      color: null,
      tile: v.swatch!,
      variantId: v.variant_ids[0],
      variantIds: v.variant_ids,
      optionId: option.option_id,
    }))

type ProductOption = NonNullable<HttpTypes.StoreProduct["options"]>[number]

/**
 * One swatch per value of `option`, using the image of a variant with that
 * value (its thumbnail, else its first image). A single-value option falls
 * back to the product's main image; values without an image show as a plain
 * colour square when the value names a colour, and are dropped otherwise.
 */
const swatchesFor = (product: HttpTypes.StoreProduct, option: ProductOption): Swatch[] => {
  const values = option.values ?? []
  const labels = getOptionValueLabels(option)
  return values
    .map((value) => {
      const matching = (product.variants ?? []).filter((v) =>
        v.options?.some((o) => o.value === value.value)
      )
      const images = matching.map((v) => v.thumbnail || v.images?.[0]?.url)
      return {
        label: labels.get(value.value) ?? value.value,
        image:
          images.find(Boolean) ||
          (values.length === 1 ? product.thumbnail ?? undefined : undefined),
        color: getColorSwatch(value.value),
        variantIds: matching.map((v) => v.id),
        optionId: option.id,
      }
    })
    .filter((s) => s.image || s.color)
}

/**
 * The card's swatches: the colour option's when the product has one.
 * Otherwise the option whose variants show the most distinct pictures
 * (e.g. "Modèle": Confort / Pochette / Vanity…), as long as there are at
 * least two; a product varying by nothing visual shows none.
 */
const getSwatches = (product: HttpTypes.StoreProduct): Swatch[] => {
  const options = product.options ?? []
  const colour = options.find((o) =>
    COLOR_OPTION_TITLES.includes(o.title?.trim().toLowerCase() ?? "")
  )
  if (colour) {
    const swatches = swatchesFor(product, colour)
    if (swatches.length) return swatches
  }
  let best: Swatch[] = []
  for (const option of options) {
    if (option === colour) continue
    const swatches = swatchesFor(product, option).filter((s) => s.image)
    const distinct = new Set(swatches.map((s) => s.image)).size
    if (distinct >= 2 && distinct > new Set(best.map((s) => s.image)).size) best = swatches
  }
  return best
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

const CARD_IMAGE_SIZES =
  "(min-width: 1024px) 25vw, (min-width: 768px) 33vw, 50vw"

/** The first gallery image (by rank) that isn't the thumbnail, if any. */
function getHoverImage(product: HttpTypes.StoreProduct): string | undefined {
  return [...(product.images ?? [])]
    .sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0))
    .map((i) => i.url)
    .find((url) => !!url && url !== product.thumbnail)
}

/**
 * Hecten product card: product on a light grey tile (products are shot on
 * transparent backgrounds), one-line title, price (rating wrapping below
 * it when space is short), and a sideways-scrolling row of square colour
 * thumbnails. Hovering a colour previews it; clicking opens the product page on it.
 * Rows have fixed heights so cards (and loading skeletons) line up.
 */
export default function ProductCard({
  product,
  rating,
  wishlistVariantId,
  filterValues,
}: {
  product: HttpTypes.StoreProduct
  /** Option values selected in the listing's filters: the card shows the matching variant */
  filterValues?: string[]
  /** Shown beside the price when the product has at least one review */
  rating?: ProductRating
  /** Variant the wishlist heart acts on; defaults to the default variant */
  wishlistVariantId?: string
}) {
  const t = useTranslations("Product.Card")
  const locale = useLocale()
  const tPrice = useTranslations("Common.Price")
  const { cheapestPrice, highestPrice } = getProductPrice({ product, locale })
  // As on hecten.com: "Starting at" when the variants are not all the same price
  const startingAt =
    !!highestPrice &&
    !!cheapestPrice &&
    highestPrice.calculated_price_number > cheapestPrice.calculated_price_number
  // The backend's swatches once loaded (null: none on this card); until then,
  // or without the swatch module, swatches drawn from the variant images
  const cardOption = useCardSwatches(product.id)
  const swatches = cardOption ? fromBackend(cardOption) : cardOption === null ? [] : getSwatches(product)
  const more = cardOption?.more ?? 0
  const round = cardOption?.display.shape === "circle" && !swatches.some((s) => s.tile?.type === "image")
  const [hovered, setHovered] = useState<Swatch | null>(null)
  // Filtered listing (e.g. Couleur: Noir): show the matching variant's photo and
  // mark its swatch
  const filterKey = (filterValues ?? []).join("|")
  const filtered = useMemo(
    () => pickFilteredVariant(product, filterValues ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [product, filterKey]
  )
  const filteredSwatch = filtered
    ? swatches.find((s) => s.variantIds?.includes(filtered.variant.id))
    : undefined
  const current = filteredSwatch ?? null
  const image = hovered?.image || filtered?.photo || filteredSwatch?.image || product.thumbnail
  // As on hecten.com, hovering the card (desktop) cross-fades to the next
  // gallery image; not while a colour/model thumbnail is shown instead
  const hoverImage =
    hovered || filtered?.photo || filteredSwatch ? undefined : getHoverImage(product)
  // Readable variant links (?couleur=noir), read back by the product page
  const linkTo = (query?: Record<string, string>) => ({
    pathname: "/products/[handle]" as const,
    params: { handle: product.handle! },
    ...(query ? { query } : {}),
  })
  // A filtered listing opens the product page on the matching variant
  const href = linkTo(filtered ? variantQuery(product, filtered.variant.id, filtered.optionIds) : undefined)
  // A swatch opens the product page with its value chosen
  const swatchHref = (sw: Swatch) =>
    linkTo(variantQuery(product, sw.variantId, sw.optionId ? [sw.optionId] : undefined))


  return (
    <article className="group relative font-[system-ui] text-[#222]">
      {/* title: the browser shows the full product name on hover, since the
          title below is cut off with an ellipsis */}
      <LocalizedClientLink
        href={href}
        tabIndex={-1}
        aria-hidden
        title={product.title ?? undefined}
        className="relative block aspect-[3/4] overflow-hidden bg-[#f0f0f0]"
      >
        {/* Edge to edge, as on hecten.com: the 3:4 photos fill the card */}
        {image && (
          <Image
            src={image}
            alt={product.title ?? ""}
            fill
            sizes={CARD_IMAGE_SIZES}
            className={`object-cover transition-opacity duration-[400ms] ${
              hoverImage ? "lg:group-hover:opacity-0" : ""
            }`}
          />
        )}
        {hoverImage && (
          <Image
            src={hoverImage}
            alt=""
            fill
            sizes={CARD_IMAGE_SIZES}
            className="hidden lg:block object-cover opacity-0 transition-opacity duration-[400ms] group-hover:opacity-100"
          />
        )}
      </LocalizedClientLink>
      <WishlistToggle product={product} variantId={wishlistVariantId} />

      {/* The link wraps the heading, so the title text is the <h3> itself */}
      <LocalizedClientLink
        href={href}
        title={product.title ?? undefined}
        className="mt-4 block hover:underline"
      >
        <h3 className="truncate text-[16px] leading-[24px] font-medium">
          {product.title}
        </h3>
      </LocalizedClientLink>
      {/* Price and rating on one line (the rating is compact on phones) */}
      <div className="flex h-[24px] items-center justify-between gap-x-2">
        {cheapestPrice && (
          <p className="min-w-0 truncate text-[15px] leading-[24px]">
            {startingAt && `${tPrice("from")} `}
            {cheapestPrice.price_type === "sale" && (
              <s className="mr-2 text-[#999]">{cheapestPrice.original_price}</s>
            )}
            {cheapestPrice.calculated_price}
          </p>
        )}
        {rating && <Stars rating={rating} />}
      </div>

      {/* Square variant thumbnails (colours, else models), scrolling sideways. Sized from the card
          width so 3.5 / 4.5 / 5.5 fit (phones / tablets / desktop): the cut
          one shows there are more to scroll */}
      <div className="mt-[14px] overflow-x-auto overflow-y-hidden overscroll-x-contain snap-x [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {swatches.length > 0 && (
          <ul
            aria-label={t("colors")}
            className={`flex ${round ? "items-center gap-[8px] p-[2px]" : "gap-[8px]"}`}
            onMouseLeave={() => setHovered(null)}
          >
            {/* Two values can share a translated label (it: "Beauty case"), so
                the key includes the position */}
            {swatches.map((s, i) => {
              const active = current?.label === s.label
              // Colours: 30px dots with a hairline border, as on hecten.com
              if (round) {
                return (
                  <li key={`${i}-${s.label}`} className="shrink-0">
                    <LocalizedClientLink
                      href={swatchHref(s)}
                      title={s.label}
                      aria-label={s.label}
                      aria-current={active ? "true" : undefined}
                      onMouseEnter={() => setHovered(s)}
                      onFocus={() => setHovered(s)}
                      onBlur={() => setHovered(null)}
                      className={`relative block w-[30px] h-[30px] overflow-hidden rounded-full border border-black/15 duration-200 ${
                        active ? "shadow-[0_0_0_1px_#fff,0_0_0_2px_#222]" : "hover:shadow-[0_0_0_1px_#fff,0_0_0_2px_#bbb]"
                      }`}
                    >
                      {s.tile && <SwatchFill swatch={s.tile} sizes="30px" />}
                    </LocalizedClientLink>
                  </li>
                )
              }
              return (
                <li
                  key={`${i}-${s.label}`}
                  className="shrink-0 snap-start w-[calc((100%-24px)/3.5)] sm:w-[calc((100%-32px)/4.5)] lg:w-[calc((100%-40px)/5.5)]"
                >
                  <LocalizedClientLink
                    href={swatchHref(s)}
                    title={s.label}
                    aria-label={s.label}
                    aria-current={active ? "true" : undefined}
                    onMouseEnter={() => setHovered(s)}
                    onFocus={() => setHovered(s)}
                    onBlur={() => setHovered(null)}
                    className={`relative block w-full aspect-square overflow-hidden bg-[#f0f0f0] border ${
                      active ? "border-black" : "border-[#ccc] hover:border-[#888]"
                    } ${round ? "rounded-full" : ""} duration-200`}
                    style={s.tile || s.image ? undefined : { backgroundColor: s.color! }}
                  >
                    {s.tile ? (
                      <SwatchFill swatch={s.tile} sizes="60px" imageClassName="p-[3px]" />
                    ) : s.image && (
                      <Image
                        src={s.image}
                        alt=""
                        fill
                        sizes="60px"
                        className="object-contain p-[3px]"
                      />
                    )}
                  </LocalizedClientLink>
                </li>
              )
            })}
            {more > 0 && round && (
              <li className="shrink-0">
                <LocalizedClientLink
                  href={href}
                  title={t("moreOptions", { count: more })}
                  aria-label={t("moreOptions", { count: more })}
                  className="flex h-[30px] items-center px-[2px] text-[13px] text-[#494949] hover:text-[#222]"
                >
                  +{more}
                </LocalizedClientLink>
              </li>
            )}
            {more > 0 && !round && (
              <li className="shrink-0 snap-start w-[calc((100%-24px)/3.5)] sm:w-[calc((100%-32px)/4.5)] lg:w-[calc((100%-40px)/5.5)]">
                <LocalizedClientLink
                  href={href}
                  title={t("moreOptions", { count: more })}
                  aria-label={t("moreOptions", { count: more })}
                  className="flex w-full aspect-square items-center justify-center border border-[#ccc] bg-white text-[13px] text-[#494949] hover:border-[#888] duration-200"
                >
                  +{more}
                </LocalizedClientLink>
              </li>
            )}
          </ul>
        )}
      </div>
    </article>
  )
}
